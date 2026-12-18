/** A fictional witness deposed twice about one mortgage file. Used by "Load sample case" and by sample mode. */

const SAMPLE_FIRST = `DEPOSITION OF KAREN WHITFIELD
Okafor v. Lindqvist Mortgage Group
March 14, 2023

EXAMINATION BY MR. HALVORSEN:

Q. Please state your name for the record.
A. Karen Whitfield.
Q. Where were you employed in June of 2021?
A. Lindqvist Mortgage Group. I was a loan processor there.
Q. Who did you report to?
A. Erik Lindqvist. He owned the brokerage.
Q. Did you work on the Okafor loan file?
A. Yes. I was the processor assigned to it.
Q. How did you communicate with Mr. Okafor while the file was open?
A. Only by email. I never spoke with him on the phone.
Q. Not once?
A. Not once. Erik handled the calls with clients.
Q. Who entered the income figure on the application?
A. I typed it in. The number came from Erik.
Q. Did you review Mr. Okafor's pay stubs before the application went to the lender?
A. No. I did not see any pay stubs before it was submitted.
Q. When was the application submitted?
A. June 3rd, 2021.
Q. What time did you leave the office that day?
A. I left at 5. I had to pick up my daughter from practice.
Q. Did you go back to the office that evening?
A. No. I went home after practice and stayed there.
Q. Was there a meeting about the file before closing?
A. Yes, on June 9th, in the conference room.
Q. What time did that meeting start?
A. Around 2 in the afternoon.
Q. Was Mr. Lindqvist at that meeting?
A. Yes, Erik was there.
Q. Roughly how large was the loan file by then?
A. About 200 pages.
Q. There is an income verification letter in the file, marked Exhibit 7. When did you first see it?
A. At the closing, on June 14th. That was the first time I saw it.
Q. You had not seen it before June 14th?
A. No.
Q. Where did Mr. Okafor sign the closing documents?
A. I think he signed them at our office, but I'm not certain.
Q. When you started at the brokerage in 2019, did you have access to the lender's underwriting portal?
A. No. Processors didn't have logins back then.
Q. Did anyone ever ask you to change a date on a document in this file?
A. No.
Q. Have you spoken with Mr. Lindqvist about this lawsuit?
A. Once, when I was served. Not since.`;

const SAMPLE_SECOND = `CONTINUED DEPOSITION OF KAREN WHITFIELD
Okafor v. Lindqvist Mortgage Group
November 6, 2024

EXAMINATION BY MS. ADEYEMI:

Q. You understand you are still under oath?
A. Yes.
Q. What was your position at Lindqvist Mortgage Group in June 2021?
A. Loan processor.
Q. And you were the processor on the Okafor file?
A. I was.
Q. Did you ever speak with Mr. Okafor by telephone?
A. Yes. I called him on June 10th to tell him the appraisal had come in. We talked for about ten minutes.
Q. Who supplied the income figure that went on the application?
A. Erik gave it to me and I entered it.
Q. Before the application was submitted, did you look at any of Mr. Okafor's pay stubs?
A. I did. I reviewed two pay stubs the day before we submitted.
Q. The application went in on what date?
A. June 3rd.
Q. Were you in the office when the lender's confirmation fax arrived that day?
A. Yes. I was at my desk when it came through. I remember because the machine jammed.
Q. The header on that fax reads 6:42 p.m. Does that match your memory?
A. I have no reason to doubt the header.
Q. Tell me about the meeting on June 9th. When did it begin?
A. We sat down at 2:10. I wrote the time in my notes.
Q. Who was in the room?
A. Erik, Mr. Okafor, and Erik's assistant, Priya Raman.
Q. How many pages was the file at that point?
A. 212. I printed it for the meeting.
Q. Who scanned documents into the loan system for this file?
A. I did. I scanned every document in the file myself during the first week of June.
Q. Was Exhibit 7, the income verification letter, in the file that week?
A. It was dated June 1st, so it would have been.
Q. Where were the closing documents signed?
A. At Mr. Okafor's house, at his kitchen table. I drove the documents out to him.
Q. In 2021, did you have a login to the lender's underwriting portal?
A. Yes. I logged in most days to check conditions.
Q. Did Mr. Lindqvist ever ask you to change a date on a document?
A. Not in this file, no.
Q. How many times have you discussed this case with Mr. Lindqvist?
A. Just the once, after I was served.`;

export const SAMPLE = {
  first: { label: 'March 14, 2023', text: SAMPLE_FIRST },
  second: { label: 'November 6, 2024', text: SAMPLE_SECOND },
};
