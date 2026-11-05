import { useEffect, useState } from "react";

type Lang = "zh" | "en";
function readLanguage(): Lang {
  const platform = localStorage.getItem("quota-language");
  if (platform?.startsWith("zh")) return "zh";
  if (platform === "en") return "en";
  return localStorage.getItem("mj-lang-v2") === "en" ? "en" : "zh";
}

export function useGameLanguage(): [Lang, (next: Lang) => void] {
  const [lang, setLang] = useState<Lang>(readLanguage);
  useEffect(() => {
    const sync = () => setLang(readLanguage());
    window.addEventListener("storage", sync);
    window.addEventListener("weavetoken:language", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("weavetoken:language", sync);
    };
  }, []);
  const changeLanguage = (next: Lang) => {
    localStorage.setItem("mj-lang-v2", next);
    const current = localStorage.getItem("quota-language");
    localStorage.setItem("quota-language", next === "en" ? "en" : current?.startsWith("zh") ? current : "zh-CN");
    setLang(next);
    window.dispatchEvent(new Event("weavetoken:language"));
  };
  return [lang, changeLanguage];
}
