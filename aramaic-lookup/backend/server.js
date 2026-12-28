const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
app.use(cors());
app.use(express.json());

const BASE_URL = 'https://daf-yomi.com';

const BROWSER_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'he-IL,he;q=0.9,en;q=0.8',
  'Accept-Encoding': 'gzip, deflate, br',
  'Referer': 'https://daf-yomi.com/',
};

/**
 * GET /api/lookup?word=WORD
 * Looks up a word in the Aramaic dictionary.
 * Returns: { found, aramaic, translation, adjacent }
 */
app.get('/api/lookup', async (req, res) => {
  const { word, wordId } = req.query;
  if (!word && !wordId) {
    return res.status(400).json({ error: 'Missing word or wordId parameter' });
  }

  try {
    let url = `${BASE_URL}/AramicDictionary.aspx?lang=arc&tab=search`;
    if (wordId) {
      url += `&wordId=${encodeURIComponent(wordId)}`;
    }
    if (word) {
      url += `&word=${encodeURIComponent(word)}`;
    }

    const response = await axios.get(url, {
      headers: BROWSER_HEADERS,
      timeout: 12000,
    });

    const result = parseDictionaryPage(response.data);
    res.json(result);
  } catch (err) {
    console.error('Lookup error:', err.message);
    res.status(502).json({ error: 'Failed to fetch from dictionary', details: err.message });
  }
});

function decodeEntities(text) {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function stripTags(html) {
  return decodeEntities(html.replace(/<[^>]*>/g, '')).trim();
}

function getAttr(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return match ? decodeEntities(match[1] ?? match[2] ?? '') : '';
}

function hasClass(tag, className) {
  return getAttr(tag, 'class').split(/\s+/).includes(className);
}

/**
 * Parse the daf-yomi.com AramicDictionary.aspx HTML response.
 *
 * Key elements:
 *   .translation-result .boldtext  → Aramaic headword
 *   .translation-result span (2nd) → Hebrew translation
 *   .adjacent-word-current         → current word title
 *   .adjacent-word-link            → nearby dictionary words
 *
 * Parsed with plain string matching (as in frontend/api/lookup.js) instead of
 * cheerio, so the backend no longer depends on domutils.
 */
function parseDictionaryPage(html) {
  const divMatch = html.match(/<div\b[^>]*class=(?:"[^"]*\btranslation-result\b[^"]*"|'[^']*\btranslation-result\b[^']*')[^>]*>([\s\S]*?)<\/div>/i);

  if (!divMatch) {
    // Check for "not found" / no result
    return { found: false, aramaic: null, translation: null, adjacent: [] };
  }

  const block = divMatch[1];

  // Aramaic headword (vocalized)
  const boldMatch = block.match(/<[^>]*class=(?:"[^"]*\bboldtext\b[^"]*"|'[^']*\bboldtext\b[^']*')[^>]*>([\s\S]*?)<\/[^>]+>/i);
  const aramaic = boldMatch ? stripTags(boldMatch[1]) : '';

  // Hebrew translation — second <span> inside .translation-result
  const spans = [...block.matchAll(/<span\b[^>]*>([\s\S]*?)<\/span>/gi)].map(m => stripTags(m[1]));
  let translation = '';
  if (spans.length >= 2) {
    translation = spans[1];
  } else if (spans.length === 1) {
    // Fallback: maybe the boldtext IS the only span
    translation = spans[0];
  }

  // Adjacent words for browsing
  const adjacent = [];
  for (const match of html.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) {
    const tag = match[0].slice(0, match[0].indexOf('>') + 1);
    if (!hasClass(tag, 'adjacent-word-link')) continue;
    const href = getAttr(tag, 'href');
    const wordIdMatch = href.match(/wordId=(\d+)/);
    adjacent.push({
      wordId: wordIdMatch ? wordIdMatch[1] : null,
      word: getAttr(tag, 'title') || stripTags(match[1]),
    });
    if (adjacent.length >= 20) break;
  }

  // Current word ID from nav arrows
  const navId = (id) => {
    for (const match of html.matchAll(/<a\b[^>]*>/gi)) {
      if (getAttr(match[0], 'id') === id) {
        return getAttr(match[0], 'href').match(/wordId=(\d+)/)?.[1] || null;
      }
    }
    return null;
  };
  const prevId = navId('ContentPlaceHolderMain_lnkbtn_wordTranslation_previous');
  const nextId = navId('ContentPlaceHolderMain_lnkbtn_wordTranslation_next');

  return {
    found: true,
    aramaic,
    translation,
    adjacent,
    nav: { prevId, nextId },
  };
}

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Aramaic dictionary proxy running on http://localhost:${PORT}`);
});
