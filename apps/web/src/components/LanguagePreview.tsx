"use client";

import { useLocale } from "next-intl";

// Draft Khmer labels from before the message files. They follow the language
// switch until each screen moves to `messages/` (document/I18N_MASTER_PLAN.md,
// step 4.6). A Khmer proofreader must approve them first. No asset metadata is
// translated here.
const labels = {
  Catalog: "បណ្ណាល័យ",
  Studio: "ស្ទូឌីយោ",
  Docs: "ឯកសារ",
  "Explore assets": "ស្វែងរកធាតុរចនា",
  "Developer docs": "ឯកសារសម្រាប់អ្នកអភិវឌ្ឍ",
  "The collection": "បណ្តុំស្នាដៃ",
  "The same border, in use": "ស៊ុមដដែល ពេលប្រើប្រាស់",
  "The code, in your color": "កូដ តាមពណ៌របស់អ្នក",
  "The people behind a piece": "អ្នកនៅពីក្រោយស្នាដៃ",
  "Installation guide": "ការណែនាំដំឡើង",
  "Customize border": "កែសម្រួលស៊ុម",
  "Search in Khmer or English": "ស្វែងរកជាភាសាខ្មែរ ឬអង់គ្លេស",
  All: "ទាំងអស់",
  Icons: "រូបតំណាង",
  Borders: "ស៊ុម",
  Filters: "តម្រង",
  "Clear filters": "សម្អាតតម្រង",
  "Cultural review": "ការពិនិត្យផ្នែកវប្បធម៌",
  Verified: "បានផ្ទៀងផ្ទាត់",
  "Not reviewed": "មិនទាន់ពិនិត្យ",
  "No cultural review": "មិនទាន់ពិនិត្យផ្នែកវប្បធម៌",
  Done: "រួចរាល់",
  Close: "បិទ",
  Customize: "កែសម្រួល",
  "Copy link": "ចម្លងតំណ",
  "Copy SVG": "ចម្លង SVG",
  "Copy CSS": "ចម្លង CSS",
  "Reuse terms": "លក្ខខណ្ឌប្រើប្រាស់ឡើងវិញ",
  "In use": "គំរូប្រើប្រាស់",
  Reset: "កំណត់ឡើងវិញ",
  Size: "ទំហំ",
  "Motif size (px)": "ទំហំក្បាច់ (px)",
  Color: "ពណ៌",
  Download: "ទាញយក",
  "About this asset": "អំពីធាតុរចនានេះ",
  Background: "ផ្ទៃខាងក្រោយ",
  Expand: "ពង្រីក",
  Finished: "រួចរាល់",
  Drawing: "គំនូរ",
  Options: "ជម្រើស",
  Credits: "ព័ត៌មានអ្នកបង្កើត",
  Creator: "អ្នកបង្កើត",
  Source: "ប្រភព",
  Code: "កូដ",
} as const;
type Label = keyof typeof labels;

export function useLabel() {
  const khmer = useLocale() === "km";
  return (key: Label) => (khmer ? labels[key] : key);
}
export function Label({ id }: { readonly id: Label }) {
  const text = useLabel()(id);
  return text === id ? id : <span lang="km">{text}</span>;
}
