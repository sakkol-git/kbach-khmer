"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { buttonClass } from "./ui";

// Draft interface copy for the documentation lead. No asset metadata is translated here.
const labels = {
  Catalog: "បណ្ណាល័យ",
  Studio: "ស្ទូឌីយោ",
  Docs: "ឯកសារ",
  "Explore assets": "ស្វែងរកធាតុរចនា",
  "Developer docs": "ឯកសារសម្រាប់អ្នកអភិវឌ្ឍ",
  "Try a sample": "សាកល្បងគំរូ",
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
  Sample: "គំរូ",
  Done: "រួចរាល់",
  Close: "បិទ",
  Customize: "កែសម្រួល",
  "Copy link": "ចម្លងតំណ",
  "Copy SVG": "ចម្លង SVG",
  "Copy CSS": "ចម្លង CSS",
  "Export settings": "ការកំណត់នាំចេញ",
  "Reuse terms": "លក្ខខណ្ឌប្រើប្រាស់ឡើងវិញ",
  "In context": "គំរូប្រើប្រាស់",
  "Tile detail": "លម្អិត",
  Reset: "កំណត់ឡើងវិញ",
  Size: "ទំហំ",
  "Motif size (px)": "ទំហំក្បាច់ (px)",
  Color: "ពណ៌",
  Download: "ទាញយក",
  "About this asset": "អំពីធាតុរចនានេះ",
  "Credits & reuse": "ប្រភព និងការប្រើប្រាស់",
  Background: "ផ្ទៃខាងក្រោយ",
  Expand: "ពង្រីក",
  Code: "កូដ",
} as const;
type Label = keyof typeof labels;

const LanguageContext = createContext({ khmer: false, toggle: () => {} });
export function LanguagePreview({ children }: { readonly children: ReactNode }) {
  const [khmer, setKhmer] = useState(false);
  return (
    <LanguageContext.Provider value={{ khmer, toggle: () => setKhmer((current) => !current) }}>
      {children}
    </LanguageContext.Provider>
  );
}
export function LanguageSwitch() {
  const { khmer, toggle } = useContext(LanguageContext);
  if (process.env.NODE_ENV !== "development") return null;
  return (
    <button
      type="button"
      className={buttonClass("secondary", "sm", "w-fit")}
      onClick={toggle}
      aria-pressed={khmer}
    >
      {khmer ? (
        "English"
      ) : (
        <>
          <span lang="km">ខ្មែរ</span> · Preview
        </>
      )}
    </button>
  );
}
export function useLabel() {
  const { khmer } = useContext(LanguageContext);
  return (key: Label) => (khmer ? labels[key] : key);
}
export function Label({ id }: { readonly id: Label }) {
  const text = useLabel()(id);
  return text === id ? id : <span lang="km">{text}</span>;
}
