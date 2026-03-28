const fs = require("fs");
const path = require("path");

const LIMIT = 500;
const ZHONGKAO_SOURCE = "\u4e2d\u8003\u9ad8\u9891 500 \u8bcd.txt";
const GAOKAO_SOURCE = "\u9ad8\u8003\u9ad8\u9891 500 \u8bcd.txt";
const ZHONGKAO_TARGET = "\u4e2d\u8003\u7b5b\u9009500\u8bcd.txt";
const GAOKAO_TARGET = "\u9ad8\u8003\u7b5b\u9009500\u8bcd.txt";

const ZHONGKAO_STOPWORDS = new Set([
  "a", "am", "an", "and", "are", "as", "at", "be", "been", "being", "but", "by", "can",
  "do", "does", "for", "from", "had", "has", "have", "he", "her", "hers", "herself", "him",
  "himself", "his", "i", "if", "in", "into", "is", "it", "its", "itself", "may", "me", "my",
  "myself", "no", "not", "of", "on", "or", "our", "ours", "ourselves", "she", "so", "than",
  "that", "the", "their", "theirs", "them", "themselves", "there", "these", "they", "this",
  "those", "to", "us", "was", "we", "were", "what", "when", "which", "while", "who", "whom",
  "whose", "why", "will", "with", "would", "you", "your", "yours", "yourself", "yourselves",
  "about", "after", "again", "against", "along", "although", "among", "around", "because",
  "before", "during", "here", "how", "only", "other", "out", "over", "since", "some", "than",
  "through", "under", "until", "up", "upon", "via", "yes", "yet",
  "page", "search", "site", "news", "mail", "service", "price", "post", "message",
]);

function readWordList(filePath) {
  return fs.readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function uniqueWords(words) {
  return [...new Set(words)];
}

function parseGaokaoXdfWords(filePath) {
  const html = fs.readFileSync(filePath, "utf8");
  const matches = [...html.matchAll(/\d+\.\s*([A-Za-z-]+)\s+[a-z./]+\s/g)];
  return matches.map((match) => match[1].toLowerCase());
}

function pickByReference(localWords, referenceWords, limit) {
  const localSet = new Set(localWords);
  const selected = [];
  const seen = new Set();

  for (const word of referenceWords) {
    if (localSet.has(word) && !seen.has(word)) {
      selected.push(word);
      seen.add(word);
      if (selected.length >= limit) {
        break;
      }
    }
  }

  return selected;
}

function fillRemaining(selected, localWords, referenceWords, limit) {
  const result = [...selected];
  const seen = new Set(result);

  for (const word of referenceWords) {
    if (!seen.has(word) && localWords.includes(word)) {
      result.push(word);
      seen.add(word);
      if (result.length >= limit) {
        return result.slice(0, limit);
      }
    }
  }

  for (const word of localWords) {
    if (!seen.has(word)) {
      result.push(word);
      seen.add(word);
      if (result.length >= limit) {
        return result.slice(0, limit);
      }
    }
  }

  return result.slice(0, limit);
}

function writeList(filePath, words) {
  fs.writeFileSync(filePath, `${words.join("\n")}\n`, "utf8");
}

function filterZhongkaoWord(word) {
  return /^[a-z-]+$/.test(word) && word.length > 2 && !ZHONGKAO_STOPWORDS.has(word);
}

function main() {
  const root = process.cwd();
  const wordDir = path.join(root, "word");
  const sourceDir = path.join(root, "tmp_freq_sources");

  const zhongkaoSource = path.join(wordDir, ZHONGKAO_SOURCE);
  const gaokaoSource = path.join(wordDir, GAOKAO_SOURCE);
  const englishFreqFile = path.join(sourceDir, "english_freq_20k.txt");

  const zhongkaoLocal = uniqueWords(readWordList(zhongkaoSource)).filter(filterZhongkaoWord);
  const gaokaoLocal = uniqueWords(readWordList(gaokaoSource));
  const englishFreq = uniqueWords(readWordList(englishFreqFile));

  const gaokaoXdf = uniqueWords(
    Array.from({ length: 10 }, (_, index) => index + 1)
      .flatMap((page) => parseGaokaoXdfWords(path.join(sourceDir, `gaokao_xdf_${page}.html`))),
  );

  const gaokaoPrimary = pickByReference(gaokaoLocal, gaokaoXdf, LIMIT);
  const gaokaoSelected = fillRemaining(gaokaoPrimary, gaokaoLocal, englishFreq, LIMIT);

  const zhongkaoPrimary = pickByReference(zhongkaoLocal, englishFreq, LIMIT);
  const zhongkaoSelected = fillRemaining(zhongkaoPrimary, zhongkaoLocal, englishFreq, LIMIT);

  const zhongkaoTarget = path.join(wordDir, ZHONGKAO_TARGET);
  const gaokaoTarget = path.join(wordDir, GAOKAO_TARGET);

  writeList(zhongkaoTarget, zhongkaoSelected);
  writeList(gaokaoTarget, gaokaoSelected);

  console.log(JSON.stringify({
    zhongkao: {
      sourceCount: zhongkaoLocal.length,
      selected: zhongkaoSelected.length,
      target: zhongkaoTarget,
      sample: zhongkaoSelected.slice(0, 20),
    },
    gaokao: {
      sourceCount: gaokaoLocal.length,
      xdfMatched: gaokaoPrimary.length,
      selected: gaokaoSelected.length,
      target: gaokaoTarget,
      sample: gaokaoSelected.slice(0, 20),
    },
  }, null, 2));
}

main();
