const express = require('express');
const cors = require('cors');
const axios = require('axios');
const cheerio = require('cheerio');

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

/**
 * Parse the daf-yomi.com AramicDictionary.aspx HTML response.
 *
 * Key elements:
 *   .translation-result .boldtext  → Aramaic headword
 *   .translation-result span (2nd) → Hebrew translation
 *   .adjacent-word-current         → current word title
 *   .adjacent-word-link            → nearby dictionary words
 */
function parseDictionaryPage(html) {
  const $ = cheerio.load(html);

  const translationDiv = $('.translation-result');

  if (translationDiv.length === 0) {
    // Check for "not found" / no result
    return { found: false, aramaic: null, translation: null, adjacent: [] };
  }

  // Aramaic headword (vocalized)
  const aramaic = translationDiv.find('.boldtext').first().text().trim();

  // Hebrew translation — second <span> inside .translation-result
  const spans = translationDiv.find('span');
  let translation = '';
  if (spans.length >= 2) {
    translation = spans.eq(1).text().trim();
  } else if (spans.length === 1) {
    // Fallback: maybe the boldtext IS the only span
    translation = spans.eq(0).text().trim();
  }

  // Adjacent words for browsing
  const adjacent = [];
  $('.adjacent-word-link').each((i, el) => {
    const href = $(el).attr('href') || '';
    const wordIdMatch = href.match(/wordId=(\d+)/);
    adjacent.push({
      wordId: wordIdMatch ? wordIdMatch[1] : null,
      word: $(el).attr('title') || $(el).text().trim(),
    });
  });

  // Current word ID from nav arrows
  const prevHref = $('#ContentPlaceHolderMain_lnkbtn_wordTranslation_previous').attr('href') || '';
  const nextHref = $('#ContentPlaceHolderMain_lnkbtn_wordTranslation_next').attr('href') || '';
  const prevId = prevHref.match(/wordId=(\d+)/)?.[1] || null;
  const nextId = nextHref.match(/wordId=(\d+)/)?.[1] || null;

  return {
    found: true,
    aramaic,
    translation,
    adjacent: adjacent.slice(0, 20),
    nav: { prevId, nextId },
  };
}

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Aramaic dictionary proxy running on http://localhost:${PORT}`);
});
