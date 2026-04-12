import https from 'node:https';

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'he-IL,he;q=0.9,en;q=0.8',
  'Referer': 'https://daf-yomi.com/',
};

function fetchHtml(url) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const options = {
      hostname: parsed.hostname,
      path: parsed.pathname + parsed.search,
      headers: BROWSER_HEADERS,
    };
    const req = https.get(options, (res) => {
      // Follow redirects
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(fetchHtml(res.headers.location));
      }
      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => resolve(data));
    });
    req.on('error', reject);
    req.setTimeout(12000, () => { req.destroy(); reject(new Error('timeout')); });
  });
}

function parse(html) {
  const blockMatch = html.match(/class='translation-result'>([\s\S]*?)<\/div>/i);
  if (!blockMatch) return { found: false, aramaic: null, translation: null, adjacent: [] };

  const block = blockMatch[1];
  const boldMatch = block.match(/class='boldtext'>([^<]+)/i);
  const aramaic = boldMatch ? boldMatch[1].trim() : '';

  const spans = [...block.matchAll(/<span[^>]*>([^<]+)<\/span>/gi)].map(m => m[1].trim());
  const translation = spans.length >= 2 ? spans[1] : '';

  const adjacent = [];
  const adjRe = /class='adjacent-word-link'\s+title='([^']+)'\s+href='[^']*wordId=(\d+)'/gi;
  let m;
  while ((m = adjRe.exec(html)) !== null && adjacent.length < 20) {
    adjacent.push({ word: m[1], wordId: m[2] });
  }

  return { found: true, aramaic, translation, adjacent };
}

export default async function handler(req, res) {
  const { word, wordId } = req.query;
  if (!word && !wordId) return res.status(400).json({ error: 'Missing word or wordId' });

  try {
    let url = 'https://daf-yomi.com/AramicDictionary.aspx?lang=arc&tab=search';
    if (wordId) url += `&wordId=${encodeURIComponent(wordId)}`;
    if (word)   url += `&word=${encodeURIComponent(word)}`;

    const html = await fetchHtml(url);
    res.setHeader('Cache-Control', 's-maxage=3600');
    return res.status(200).json(parse(html));
  } catch (err) {
    return res.status(502).json({ error: err.message });
  }
}
