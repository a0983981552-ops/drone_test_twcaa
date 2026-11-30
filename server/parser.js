import AdmZip from 'adm-zip';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse/lib/pdf-parse.js');

export const CHAPTER_NAMES = {
  1: '第一章 民用航空法及相關法規',
  2: '第二章 基礎飛行原理',
  3: '第三章 氣象',
  4: '第四章 緊急處置與飛行決策',
};

const CH_CHAR_MAP = { 一: 1, 二: 2, 三: 3, 四: 4, '1': 1, '2': 2, '3': 3, '4': 4 };

function decodeXmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractTextFromParagraphXml(pXml) {
  // Replace tabs and breaks with markers, then collect <w:t> contents
  let out = '';
  const tokenRegex = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\s*\/>|<w:br(?:\s[^>]*)?\/>/g;
  let m;
  while ((m = tokenRegex.exec(pXml)) !== null) {
    if (m[1] !== undefined) {
      out += decodeXmlEntities(m[1]);
    } else if (m[0].startsWith('<w:tab')) {
      out += '\t';
    } else {
      out += '\n';
    }
  }
  return out.trim();
}

/**
 * Extract ordered top-level blocks (paragraphs and tables) from DOCX buffer.
 */
function extractDocxBlocks(buffer) {
  const zip = new AdmZip(buffer);
  const entry = zip.getEntry('word/document.xml');
  if (!entry) {
    throw new Error('無效的 DOCX 檔案（找不到 word/document.xml）。');
  }
  const xml = entry.getData().toString('utf8');
  const bodyMatch = xml.match(/<w:body[^>]*>([\s\S]*)<\/w:body>/);
  if (!bodyMatch) {
    throw new Error('無法讀取 DOCX 文件內容（找不到 w:body）。');
  }
  const bodyXml = bodyMatch[1];

  // Parse top-level <w:p> and <w:tbl> in order using tag depth tracking
  const blocks = [];
  const tagRegex = /<(\/?)w:(p|tbl)(?=[\s/>])([^>]*)>/g;
  let depth = 0;
  let blockStart = -1;
  let blockType = null;
  let m;

  while ((m = tagRegex.exec(bodyXml)) !== null) {
    const isClose = m[1] === '/';
    const tagName = m[2];
    const isSelfClose = m[3].trimEnd().endsWith('/');

    if (!isClose && !isSelfClose) {
      if (depth === 0) {
        blockStart = m.index;
        blockType = tagName;
      }
      depth++;
    } else if (isSelfClose) {
      // Self-closing empty paragraph/table at depth 0, ignore
    } else {
      depth--;
      if (depth === 0 && blockStart !== -1 && blockType === tagName) {
        const chunk = bodyXml.slice(blockStart, m.index + m[0].length);
        if (blockType === 'p') {
          const text = extractTextFromParagraphXml(chunk);
          if (text) blocks.push({ type: 'p', text });
        } else if (blockType === 'tbl') {
          const rows = [];
          const trRegex = /<w:tr(?:\s[^>]*)?>([\s\S]*?)<\/w:tr>/g;
          let trM;
          while ((trM = trRegex.exec(chunk)) !== null) {
            const cells = [];
            const tcRegex = /<w:tc(?:\s[^>]*)?>([\s\S]*?)<\/w:tc>/g;
            let tcM;
            while ((tcM = tcRegex.exec(trM[1])) !== null) {
              const pTexts = [];
              const pRegex = /<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g;
              let pM;
              while ((pM = pRegex.exec(tcM[1])) !== null) {
                const pt = extractTextFromParagraphXml(pM[0]);
                if (pt) pTexts.push(pt);
              }
              cells.push(pTexts.join(' ').trim());
            }
            if (cells.length) rows.push(cells);
          }
          if (rows.length) blocks.push({ type: 'tbl', rows });
        }
        blockStart = -1;
        blockType = null;
      }
    }
  }
  return blocks;
}

/**
 * Extract answers from table rows or plain text lines.
 * Supports:
 *  - Pure letters: A, B, C, D
 *  - Number + letter: "1. A", "1 A", "1:A"
 *  - Alternating header number row ("1 2 3 4 5") + answer row ("A B C D D")
 */
function parseAnswersFromCells(cells) {
  const answers = [];
  for (const rawCell of cells) {
    const c = String(rawCell || '').trim().toUpperCase();
    if (!c) continue;
    if (/^[ABCD]$/.test(c)) {
      answers.push(c);
      continue;
    }
    const numAns = c.match(/^\d+[\.\s:：、\-\)]+([ABCD])$/);
    if (numAns) {
      answers.push(numAns[1]);
      continue;
    }
    // Multiple letters or pairs in one cell/line: e.g. "A B C D D" or "| A | B | C |" or "1.A 2.B 3.C"
    const cleaned = c.replace(/\|/g, ' ').trim();
    const pairMatches = [...cleaned.matchAll(/\b\d+[\.\s:：、\-\)]+([ABCD])\b/g)];
    if (pairMatches.length > 0) {
      for (const pm of pairMatches) answers.push(pm[1]);
      continue;
    }
    const tokens = cleaned.split(/\s+/).filter(Boolean);
    if (tokens.length > 0 && tokens.every((t) => /^[ABCD]+$/.test(t))) {
      for (const tok of tokens) {
        for (const ch of tok) answers.push(ch);
      }
      continue;
    }
    // Also handle mixed number+letter chunks like "1A 2B 3C" or "1.A2.B"
    const compactPairs = [...cleaned.matchAll(/\d+[\.\s:：、\-\)]*([ABCD])(?=\s|$|\d)/g)];
    if (compactPairs.length > 0) {
      for (const pm of compactPairs) answers.push(pm[1]);
    }
  }
  return answers;
}

/**
 * Auto-classify a question into one of the 4 CAA chapters when the source document has no chapter headers
 * (e.g., 屆期換證 question bank).
 */
export function classifyChapterByKeywords(stem, options = {}) {
  const text = `${stem} ${options.A || ''} ${options.B || ''} ${options.C || ''} ${options.D || ''}`;

  // Chapter 4: Emergency procedures, risk management, fatigue, CRM, pre-flight checks
  const ch4Keywords = [
    '緊急處置', '失效', '異常', '迫降', '返航模式', '失速', '低油量', '低電量',
    '過度換氣', '疲勞', '脫水', '熱中暑', '飛行決策', '風險管理', '危害', '狀況警覺',
    '起飛前檢查', '飛行前', '檢查項目', '自動決策', 'IMSAFE', 'PAVE', '避障', '抗組織胺',
    '干擾/遮蔽', 'Fail Safe', '失效保護', '減災飛行', '組員資源管理',
  ];
  // Chapter 3: Meteorology, air density, pressure altitude, density altitude, fog, clouds, fronts, METAR/TAF, sunrise/sunset
  const ch3Keywords = [
    '空氣密度', '密度高度', '壓力高度', '國際標準大氣', '1,013.25', '1013.2', '29.92',
    '對流層', '大氣壓力', '氣壓', '風切', '微爆氣流', '逆溫層', '露點', '相對濕度', '相對溼度',
    '平流霧', '輻射霧', '蒸氣霧', '鋒面霧', '山坡霧', '積雲', '層雲', '卷雲', '高雲族', '中雲族', '低雲族',
    '氣團', '鋒面', '冷鋒', '暖鋒', '滯留鋒', '雷雨', '積冰', 'METAR', 'TAF', '航空例行天氣報告',
    '終端機場天氣', '中央氣象局', '曙光', '暮光', '暖空氣', '冷空氣', '濕空氣', '乾空氣', '背風面', '迎風面',
  ];
  // Chapter 2: Flight principles, propulsion, motors, ESC, battery, propeller, sensors, coordinates, altitudes
  const ch2Keywords = [
    '動力系統', '無刷', '有刷', '馬達', 'KV值', '電子調速器', 'PWM', 'BEC', '螺旋槳', '螺距', '槳葉',
    'CW', 'CCW', '電池', '6s', '並聯', '串聯', '分壓', '四軸', '多旋翼', '直昇機', '揮舞運動', '擺振運動',
    '牛頓', '柏努利', '連續性定理', '升力', '阻力', '推力', '重力', '攻角', '副翼', '升降舵', '方向舵',
    '襟翼', '尾翼', '起落架', '重心', '負載係數', '慣性量測', 'IMU', '陀螺儀', '加速規', '感測器',
    '功率', '自由度', '勻速飛行', '經緯度', '座標', '度分秒', '實際高度', '平均海平面', '橢球高', '大地高',
    '指示高度', '真高度', '絕對高度', '天線支架', '載重', '航向', '空速', '飄降比',
  ];
  // Chapter 1: Aviation Act, regulations, penalties, registration, certification, airspace, ATC, accident reporting
  const ch1Keywords = [
    '民用航空法', '民航法', '遙控無人機管理規則', '罰鍰', '新臺幣', '沒入', '操作證', '普通操作證',
    '專業操作證', '學習操作證', '體格檢查', '註冊', '型式檢驗', '實體檢驗', '產品資訊登錄', '電子商務',
    '禁航區', '限航區', '綠區', '黃區', '紅區', '能力審查', '作業手冊', '活動申請', '活動計畫書',
    '責任險', '責任保險', '運輸事故調查法', '運安會', '飛安相關事件', '飛航安全相關事件', '通報民航局',
    '近場臺', '近場管制', '飛航情報區', '航管', '保安管制區', '協調人員', '協調員', '目視觀察員',
    '農噴', '農藥噴灑', '農政機關', '危險物品', '投擲或噴灑', '延伸視距', '自然人', '法人', '外國人',
    '飛航公告', 'NOTAM', '日落後至日出前', '400呎', '30公尺', '250公克', '2公斤', '15公斤', '25公斤', '150公斤',
  ];

  let scores = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const kw of ch4Keywords) if (text.includes(kw)) scores[4] += 3;
  for (const kw of ch3Keywords) if (text.includes(kw)) scores[3] += 3;
  for (const kw of ch2Keywords) if (text.includes(kw)) scores[2] += 2.5;
  for (const kw of ch1Keywords) if (text.includes(kw)) scores[1] += 2.5;

  // Priority disambiguation for specific well-known topics
  if (stem.includes('緊急處置') || stem.includes('處置程序') || stem.includes('失效')) {
    if (!stem.includes('通報') && !stem.includes('罰鍰')) return 4;
  }
  if (stem.includes('空氣密度') || stem.includes('密度高度') || stem.includes('壓力高度') || stem.includes('曙光') || stem.includes('暮光')) {
    return 3;
  }
  if (stem.includes('罰鍰') || stem.includes('民航法') || stem.includes('近場臺') || stem.includes('運安會') || stem.includes('操作證')) {
    return 1;
  }

  let bestCh = 1;
  let bestScore = -1;
  for (const ch of [1, 2, 3, 4]) {
    if (scores[ch] > bestScore) {
      bestScore = scores[ch];
      bestCh = ch;
    }
  }
  return bestScore > 0 ? bestCh : 1;
}

/**
 * Clean option lines if a single line contains multiple options like "(A) xxx (B) yyy" (common in PDFs).
 */
function splitInlineOptions(line) {
  const normalized = line.replace(/（([ABCD])）/g, '($1)');
  // Check if line starts with (A)-(D) or contains multiple (A)/(B)/(C)/(D)
  const parts = normalized.split(/(?=\([ABCD]\))/).map((s) => s.trim()).filter(Boolean);
  if (parts.length > 1) {
    return parts;
  }
  return [normalized.trim()];
}

/**
 * Unified parser operating on structured blocks [{type:'p', text} | {type:'tbl', rows}]
 */
function parseBlocks(blocks) {
  let updatedDate = '';
  let hasChapterHeaders = false;
  let currentChapter = 1;
  let inAnswers = false;
  let currentAnsChapter = null;

  const chapterQs = { 1: [], 2: [], 3: [], 4: [] };
  const chapterAns = { 1: [], 2: [], 3: [], 4: [] };
  const flatQs = [];
  const flatAns = [];

  let pendingStem = [];
  let currentQ = null;
  const warnings = [];

  function flushCurrentQ() {
    if (currentQ) {
      const optCount = Object.keys(currentQ.options).length;
      if (optCount === 4 && currentQ.question) {
        if (hasChapterHeaders) {
          chapterQs[currentQ.chapter].push(currentQ);
        } else {
          flatQs.push(currentQ);
        }
      } else if (currentQ.question) {
        warnings.push(`略過不完整題目（選項數 ${optCount}）：${currentQ.question.slice(0, 30)}...`);
      }
    }
    currentQ = null;
    pendingStem = [];
  }

  // First pass: detect if document has chapter headers
  for (const b of blocks) {
    if (b.type === 'p' && /^第[一二三四]章/.test(b.text.trim()) && !/答案/.test(b.text)) {
      hasChapterHeaders = true;
      break;
    }
  }

  for (const b of blocks) {
    if (b.type === 'tbl') {
      if (inAnswers) {
        const flatCells = b.rows.flat();
        const ans = parseAnswersFromCells(flatCells);
        if (hasChapterHeaders && currentAnsChapter) {
          chapterAns[currentAnsChapter].push(...ans);
        } else {
          flatAns.push(...ans);
        }
      }
      continue;
    }

    // Split multi-line paragraph or inline options
    const rawLines = b.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (const rawLine of rawLines) {
      // Ignore obvious page numbers like "- 12 -" or "第 3 頁" or standalone numbers while in chaptered mode
      if (/^[-–—]\s*\d+\s*[-–—]$/.test(rawLine) || /^第\s*\d+\s*頁/.test(rawLine)) {
        continue;
      }

      if (/最近更新日期/.test(rawLine)) {
        const parts = rawLine.split(/[：:]/);
        if (parts.length > 1) updatedDate = parts.slice(1).join(':').trim();
        continue;
      }
      if (/學科測驗題庫/.test(rawLine) && rawLine.length < 30) {
        continue;
      }

      // Check answer section header: "第一章 ... 答案" or "答案對照表" or "解答"
      const mChAns = rawLine.match(/^第([一二三四])章.*答案/);
      if (mChAns) {
        flushCurrentQ();
        inAnswers = true;
        currentAnsChapter = CH_CHAR_MAP[mChAns[1]];
        continue;
      }
      if (/^(答案對照表|標準答案|參考答案|解答|答案)$/.test(rawLine) || (/答案對照表/.test(rawLine) && rawLine.length < 20)) {
        flushCurrentQ();
        inAnswers = true;
        currentAnsChapter = null;
        continue;
      }

      // Check chapter header (not answer header)
      const mCh = rawLine.match(/^第([一二三四])章/);
      if (mCh && !inAnswers) {
        flushCurrentQ();
        currentChapter = CH_CHAR_MAP[mCh[1]];
        continue;
      }

      if (inAnswers) {
        const ans = parseAnswersFromCells([rawLine]);
        if (ans.length > 0) {
          if (hasChapterHeaders && currentAnsChapter) {
            chapterAns[currentAnsChapter].push(...ans);
          } else {
            flatAns.push(...ans);
          }
        }
        continue;
      }

      // Normal question / option line
      const subLines = splitInlineOptions(rawLine);
      for (const line of subLines) {
        const mOpt = line.match(/^\(([ABCD])\)\s*(.+)$/);
        if (mOpt) {
          const optKey = mOpt[1];
          const optVal = mOpt[2].replace(/\s+/g, ' ').trim();
          if (optKey === 'A') {
            if (currentQ && Object.keys(currentQ.options).length === 4) {
              if (hasChapterHeaders) {
                chapterQs[currentQ.chapter].push(currentQ);
              } else {
                flatQs.push(currentQ);
              }
              currentQ = null;
            }
            let stem = pendingStem.join(' ').replace(/\s+/g, ' ').trim();
            // Strip leading question number (e.g., "1\t", "12. ", "175 ")
            stem = stem.replace(/^\d+[\t\.\s、\)]*/, '').trim();
            currentQ = {
              chapter: currentChapter,
              question: stem,
              options: { A: optVal },
            };
            pendingStem = [];
          } else if (currentQ) {
            currentQ.options[optKey] = optVal;
          }
        } else {
          // Could be continuation of option D? Only if it doesn't look like a new question
          if (currentQ && Object.keys(currentQ.options).length === 4) {
            if (hasChapterHeaders) {
              chapterQs[currentQ.chapter].push(currentQ);
            } else {
              flatQs.push(currentQ);
            }
            currentQ = null;
            pendingStem.push(line);
          } else if (currentQ && Object.keys(currentQ.options).length > 0) {
            // Wrapped line of an existing option (common in PDFs!)
            const keys = Object.keys(currentQ.options);
            const lastKey = keys[keys.length - 1];
            currentQ.options[lastKey] = `${currentQ.options[lastKey]} ${line}`.replace(/\s+/g, ' ').trim();
          } else {
            // Stem line (or standalone number before stem, e.g., renewal Q175)
            pendingStem.push(line);
          }
        }
      }
    }
  }
  flushCurrentQ();

  // Assemble final questions with matched answers
  const questions = [];
  const chapterSummary = { 1: 0, 2: 0, 3: 0, 4: 0 };
  let totalAnswers = 0;

  if (hasChapterHeaders) {
    for (const ch of [1, 2, 3, 4]) {
      const qs = chapterQs[ch];
      const ans = chapterAns[ch];
      totalAnswers += ans.length;
      if (qs.length !== ans.length) {
        warnings.push(`第 ${ch} 章題目數 (${qs.length}) 與答案數 (${ans.length}) 不一致！`);
      }
      const count = Math.min(qs.length, ans.length);
      for (let i = 0; i < count; i++) {
        const q = qs[i];
        questions.push({
          chapter: ch,
          chapter_name: CHAPTER_NAMES[ch],
          question: q.question,
          option_a: q.options.A,
          option_b: q.options.B,
          option_c: q.options.C,
          option_d: q.options.D,
          answer: ans[i],
        });
        chapterSummary[ch]++;
      }
    }
  } else {
    totalAnswers = flatAns.length;
    if (flatQs.length !== flatAns.length) {
      warnings.push(`題目總數 (${flatQs.length}) 與答案總數 (${flatAns.length}) 不一致！`);
    }
    const count = Math.min(flatQs.length, flatAns.length);
    for (let i = 0; i < count; i++) {
      const q = flatQs[i];
      const ch = classifyChapterByKeywords(q.question, q.options);
      questions.push({
        chapter: ch,
        chapter_name: CHAPTER_NAMES[ch],
        question: q.question,
        option_a: q.options.A,
        option_b: q.options.B,
        option_c: q.options.C,
        option_d: q.options.D,
        answer: flatAns[i],
      });
      chapterSummary[ch]++;
    }
  }

  return {
    formatDetected: hasChapterHeaders ? '分章節題庫格式（普通／專業）' : '連續題號格式（屆期換證，已自動依內容歸類四章）',
    updatedDate,
    totalParsedQuestions: hasChapterHeaders
      ? chapterQs[1].length + chapterQs[2].length + chapterQs[3].length + chapterQs[4].length
      : flatQs.length,
    totalParsedAnswers: totalAnswers,
    matchedCount: questions.length,
    chapterSummary,
    warnings,
    questions,
  };
}

export async function parseQuestionFile(buffer, originalFilename = '') {
  const lower = originalFilename.toLowerCase();
  if (lower.endsWith('.docx')) {
    const blocks = extractDocxBlocks(buffer);
    return parseBlocks(blocks);
  }
  if (lower.endsWith('.pdf')) {
    const data = await pdfParse(buffer);
    const lines = String(data.text || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const blocks = lines.map((text) => ({ type: 'p', text }));
    return parseBlocks(blocks);
  }
  // Fallback: plain text / markdown
  const text = buffer.toString('utf8');
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const blocks = lines.map((line) => ({ type: 'p', text: line }));
  return parseBlocks(blocks);
}
