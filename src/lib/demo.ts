import type { Candidate } from './types';

/**
 * Detector output for the bundled sample case, written by hand in the shape Claude returns.
 * Without an API key the app runs this through the real verification and scoring code,
 * so the sample can be explored before a key is set up. It is not a recorded API response.
 */
export const DEMO_CANDIDATES: Candidate[] = [
  {
    topic: 'Phone contact with Mr. Okafor',
    summary:
      'In 2023 she said all contact was by email and she never spoke with him by phone. In 2024 she described calling him on June 10th and talking for about ten minutes.',
    first: {
      exchangeId: 'D1-5',
      quote: 'Only by email. I never spoke with him on the phone.',
      pivot: 'never spoke with him on the phone',
    },
    second: {
      exchangeId: 'D2-4',
      quote: 'Yes. I called him on June 10th to tell him the appraisal had come in. We talked for about ten minutes.',
      pivot: 'I called him',
    },
    relation: 'opposite',
    premises: [],
    sameSubject: 'certain',
    innocentReading: 'None. A ten-minute call is contact by phone.',
    innocentReadingStrength: 'none',
  },
  {
    topic: 'Review of pay stubs before submission',
    summary:
      'She first denied seeing any pay stubs before the application was submitted, then said she reviewed two of them the day before.',
    first: {
      exchangeId: 'D1-8',
      quote: 'No. I did not see any pay stubs before it was submitted.',
      pivot: 'did not see any pay stubs',
    },
    second: {
      exchangeId: 'D2-6',
      quote: 'I did. I reviewed two pay stubs the day before we submitted.',
      pivot: 'reviewed two pay stubs',
    },
    relation: 'opposite',
    premises: [],
    sameSubject: 'certain',
    innocentReading: 'None. Both answers respond to the same question about the same application.',
    innocentReadingStrength: 'none',
  },
  {
    topic: 'Where the closing documents were signed',
    summary:
      'She first placed the signing at the brokerage office, with a stated doubt. She later said it happened at Mr. Okafor’s kitchen table and that she drove the documents there herself.',
    first: {
      exchangeId: 'D1-18',
      quote: 'I think he signed them at our office, but I’m not certain.',
      pivot: 'at our office',
    },
    second: {
      exchangeId: 'D2-15',
      quote: 'At Mr. Okafor’s house, at his kitchen table. I drove the documents out to him.',
      pivot: 'At Mr. Okafor’s house',
    },
    relation: 'opposite',
    premises: [],
    sameSubject: 'certain',
    innocentReading: 'She said in 2023 that she was not certain, so the later answer can be presented as a corrected memory.',
    innocentReadingStrength: 'weak',
  },
  {
    topic: 'Whereabouts on the evening of June 3rd',
    summary:
      'She said she left the office at 5 on June 3rd and did not return. She later said she was at her desk when the lender’s fax arrived, and the fax header reads 6:42 p.m.',
    first: {
      exchangeId: 'D1-10',
      quote: 'I left at 5. I had to pick up my daughter from practice.',
      pivot: 'left at 5',
    },
    second: {
      exchangeId: 'D2-8',
      quote: 'Yes. I was at my desk when it came through.',
      pivot: 'at my desk when it came through',
    },
    relation: 'incompatible',
    premises: [
      'The fax arrived at 6:42 p.m. on June 3rd; the witness did not dispute the header.',
      'She testified that she did not go back to the office that evening, so she was not at her desk at 6:42 p.m.',
    ],
    sameSubject: 'certain',
    innocentReading: 'She may be remembering the fax machine jamming on a different day.',
    innocentReadingStrength: 'weak',
  },
  {
    topic: 'When she first saw Exhibit 7',
    summary:
      'She said she first saw the income verification letter at the June 14th closing. She later said she personally scanned every document in the file during the first week of June, and that the letter would have been in the file then.',
    first: {
      exchangeId: 'D1-16',
      quote: 'At the closing, on June 14th. That was the first time I saw it.',
      pivot: 'the first time I saw it',
    },
    second: {
      exchangeId: 'D2-13',
      quote: 'I did. I scanned every document in the file myself during the first week of June.',
      pivot: 'scanned every document in the file myself',
    },
    relation: 'incompatible',
    premises: [
      'Exhibit 7 was in the file during the first week of June; the witness said it would have been.',
      'Scanning a document yourself means you have seen it.',
    ],
    sameSubject: 'probable',
    innocentReading:
      'She may have fed pages through the scanner without reading them, or the letter may have been added to the file after she scanned it.',
    innocentReadingStrength: 'weak',
  },
  {
    topic: 'Start time of the June 9th meeting',
    summary: 'The first deposition puts the start at around 2 in the afternoon. The second gives 2:10 from her notes.',
    first: { exchangeId: 'D1-13', quote: 'Around 2 in the afternoon.', pivot: 'Around 2' },
    second: { exchangeId: 'D2-10', quote: 'We sat down at 2:10.', pivot: '2:10' },
    relation: 'compatible',
    premises: [],
    sameSubject: 'certain',
    innocentReading: '“Around 2” covers 2:10.',
    innocentReadingStrength: 'strong',
  },
  {
    topic: 'Size of the loan file',
    summary: 'She estimated the file at about 200 pages, then gave an exact count of 212.',
    first: { exchangeId: 'D1-15', quote: 'About 200 pages.', pivot: 'About 200 pages' },
    second: { exchangeId: 'D2-12', quote: '212.', pivot: '212' },
    relation: 'compatible',
    premises: [],
    sameSubject: 'certain',
    innocentReading: 'An estimate of about 200 is consistent with a count of 212.',
    innocentReadingStrength: 'strong',
  },
  {
    topic: 'Who attended the June 9th meeting',
    summary:
      'The second deposition names Mr. Okafor and Priya Raman as well as Mr. Lindqvist. The first was only asked whether Mr. Lindqvist attended.',
    first: { exchangeId: 'D1-14', quote: 'Yes, Erik was there.', pivot: 'Erik was there' },
    second: {
      exchangeId: 'D2-11',
      quote: 'Erik, Mr. Okafor, and Erik’s assistant, Priya Raman.',
      pivot: 'Erik’s assistant, Priya Raman',
    },
    relation: 'compatible',
    premises: [],
    sameSubject: 'certain',
    innocentReading: 'The first question asked only about Mr. Lindqvist, and she answered it.',
    innocentReadingStrength: 'strong',
  },
  {
    topic: 'Access to the underwriting portal',
    summary:
      'She said processors had no portal logins when she started in 2019, and that in 2021 she logged in most days. The two answers cover different years.',
    first: {
      exchangeId: 'D1-19',
      quote: 'No. Processors didn’t have logins back then.',
      pivot: 'didn’t have logins back then',
    },
    second: {
      exchangeId: 'D2-16',
      quote: 'Yes. I logged in most days to check conditions.',
      pivot: 'logged in most days',
    },
    relation: 'compatible',
    premises: [],
    sameSubject: 'uncertain',
    innocentReading: 'Portal access changed between 2019 and 2021.',
    innocentReadingStrength: 'strong',
  },
];
