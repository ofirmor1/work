// Vercel Serverless Function
// Uses only built-in Node.js fetch (Node 18+) — no external dependencies needed.

const BASE_URL = 'https://daf-yomi.com';

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'he-IL,he;q=0.9,en;q=0.8',
  'Referer': 'https://daf-yomi.com/',
};

export default async function handler(req, res) {
  const { word, wordId } = req.query;
  if (!word && !wordId) {
    return res.status(400).json({ error: 'Missing word or wordId' });
  }

  try {
    let url = `${BASE_URL}/AramicDictionary.aspx?lang=arc&tab=search`;
    if (wordId) url += `&wordId=${encodeURIComponent(wordId)}`;
    if (word)   url += `&word=${encodeURIComponent(word)}`;

    const response = await fetch(url, { headers: BROWSER_HEADERS });
    const html = await response.text();
    const result = parse(html);

    res.setHeader('Cache-Control', 's-maxage=3600');
    return res.status(200).json(result);
  } catch (err) {
    return res.status(502).json({ error: err.message });
  }
}

function extractTag(html, className) {
  const re = new RegExp(`class=['"]${className}['"][^>]*>([^<]*)`, 'i');
  const m = html.match(re);
  return m ? m[1].trim() : '';
}

function parse(html) {
  // Find .translation-result block
  const blockMatch = html.match(/class=['"]translation-result['"][^>]*>([\s\S]*?)<\/div>/i);
  if (!blockMatch) return { found: false, aramaic: null, translation: null, adjacent: [] };

  const block = blockMatch[1];

  // Aramaic headword — inside .boldtext span
  const aramaic = extractTagFromBlock(block, 'boldtext');

  // Translation — second <span> after the dash
  const spans = [...block.matchAll(/<span[^>]*>([^<]+)<\/span>/gi)].map(m => m[1].trim());
  const translation = spans.length >= 2 ? spans[1] : (spans[0] || '');

  // Adjacent words
  const adjacent = [];
  const adjRe = /class=['"]adjacent-word-link['"][^>]*title=['"]([^'"]+)['"][^>]*href=['"]([^'"]+)['"]/gi;
  let adjMatch;
  while ((adjMatch = adjRe.exec(html)) !== null && adjacent.length < 20) {
    const wordIdMatch = adjMatch[2].match(/wordId=(\d+)/);
    adjacent.push({ word: adjMatch[1], wordId: wordIdMatch ? wordIdMatch[1] : null });
  }

  return { found: true, aramaic, translation, adjacent };
}

function extractTagFromBlock(block, className) {
  const re = new RegExp(`class=['"]${className}['"][^>]*>([^<]*)`, 'i');
  const m = block.match(re);
  return m ? m[1].trim() : '';
}
