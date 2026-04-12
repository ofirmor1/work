// Vercel Serverless Function — replaces the standalone Node.js backend.
// Deployed automatically alongside the React frontend on Vercel.
// Accessible at /api/lookup?word=... from the same origin.

const axios = require('axios');
const cheerio = require('cheerio');

const BASE_URL = 'https://daf-yomi.com';

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 ' +
    '(KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'he-IL,he;q=0.9,en;q=0.8',
  'Accept-Encoding': 'gzip, deflate, br',
  Referer: 'https://daf-yomi.com/',
};

module.exports = async function handler(req, res) {
  const { word, wordId } = req.query;

  if (!word && !wordId) {
    return res.status(400).json({ error: 'Missing word or wordId parameter' });
  }

  try {
    let url = `${BASE_URL}/AramicDictionary.aspx?lang=arc&tab=search`;
    if (wordId) url += `&wordId=${encodeURIComponent(wordId)}`;
    if (word)   url += `&word=${encodeURIComponent(word)}`;

    const response = await axios.get(url, {
      headers: BROWSER_HEADERS,
      timeout: 12000,
    });

    const result = parseDictionaryPage(response.data);
    res.setHeader('Cache-Control', 's-maxage=3600');
    return res.status(200).json(result);
  } catch (err) {
    console.error('Lookup error:', err.message);
    return res
      .status(502)
      .json({ error: 'Failed to fetch from dictionary', details: err.message });
  }
};

function parseDictionaryPage(html) {
  const $ = cheerio.load(html);
  const translationDiv = $('.translation-result');

  if (translationDiv.length === 0) {
    return { found: false, aramaic: null, translation: null, adjacent: [] };
  }

  const aramaic = translationDiv.find('.boldtext').first().text().trim();

  const spans = translationDiv.find('span');
  let translation = '';
  if (spans.length >= 2) {
    translation = spans.eq(1).text().trim();
  }

  const adjacent = [];
  $('.adjacent-word-link').each((i, el) => {
    const href = $(el).attr('href') || '';
    const wordIdMatch = href.match(/wordId=(\d+)/);
    adjacent.push({
      wordId: wordIdMatch ? wordIdMatch[1] : null,
      word: $(el).attr('title') || $(el).text().trim(),
    });
  });

  const prevHref =
    $('#ContentPlaceHolderMain_lnkbtn_wordTranslation_previous').attr('href') || '';
  const nextHref =
    $('#ContentPlaceHolderMain_lnkbtn_wordTranslation_next').attr('href') || '';

  return {
    found: true,
    aramaic,
    translation,
    adjacent: adjacent.slice(0, 20),
    nav: {
      prevId: prevHref.match(/wordId=(\d+)/)?.[1] || null,
      nextId: nextHref.match(/wordId=(\d+)/)?.[1] || null,
    },
  };
}
