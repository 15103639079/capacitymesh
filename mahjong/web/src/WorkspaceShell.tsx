import { useEffect, useState, type ReactNode } from "react";
import { ThemeToggle } from "./theme";
import { useAcu } from "./acu/store";

export default function WorkspaceShell({ children, lang, setLang, onHome }: { children: ReactNode; lang: "zh" | "en"; setLang: (lang: "zh" | "en") => void; onHome: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { status } = useAcu();
  const zh = lang === "zh";
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  const links = [
    ["/?view=overview", zh ? "总览" : "Overview"],
    ["/?view=pools", zh ? "容量储备" : "Shared pools"],
    ["/?view=ledger", zh ? "ACU 账户" : "ACU ledger"],
    ["/?view=routing", zh ? "智能路由" : "Routing"],
    ["/?view=members", zh ? "成员与权限" : "Members"],
    ["/?view=providers", zh ? "贡献 API 节点" : "Contribute API"],
    ["/?view=settings", zh ? "规则设置" : "Settings"],
  ];
  return <div className={`wt-game-layout${menuOpen ? " is-menu-open" : ""}`}>
    <header className="wt-game-header">
      <a className="cm-brand" href="/" aria-label={zh ? "返回平台" : "Back to platform"}>
        <span className="wt-brand-symbol"><img className="wt-logo-light" src="/game/weavetoken-symbol.svg?v=20261014-weave-4" width="32" height="32" alt="" /><img className="wt-logo-dark" src="/game/weavetoken-symbol-coral.svg?v=20261014-weave-4" width="32" height="32" alt="" /></span><strong>weavetoken</strong>
      </a>
      <span className="wt-game-breadcrumb">{zh ? "牌桌俱乐部 / 游戏大厅" : "Table club / Game lounge"}</span>
      <button type="button" className="cm-toolbar-button wt-menu-toggle" aria-expanded={menuOpen} aria-controls="game-navigation" onClick={() => setMenuOpen(!menuOpen)} aria-label={zh ? (menuOpen ? "关闭导航" : "打开导航") : (menuOpen ? "Close navigation" : "Open navigation")}><span className="wt-menu-icon" aria-hidden="true"><span /><span /><span /></span><span>{zh ? "功能菜单" : "Menu"}</span></button>
      <div className="wt-game-header-actions">
        <a className="wt-pro-link" href="/?view=overview#pro-membership-card">Pro · $8/{zh ? "月" : "mo"}</a>
        <ThemeToggle lang={lang} />
        <button className="cm-language-button" type="button" onClick={() => setLang(zh ? "en" : "zh")}>{zh ? "EN" : "中文"}</button>
        <a className="wt-account-link" href={status === "authed" ? "/?view=ledger" : "/?auth=login&return=%2Fgame%2F"}>{status === "authed" ? (zh ? "我的账户" : "My account") : (zh ? "登录" : "Sign in")}</a>
      </div>
    </header>
    {menuOpen && <button className="wt-game-scrim" type="button" aria-label={zh ? "关闭导航" : "Close navigation"} onClick={() => setMenuOpen(false)} />}
    <nav id="game-navigation" className="wt-game-navigation" aria-label={zh ? "工作区" : "Workspace"}>
      <small>{zh ? "工作台" : "Workspace"}</small>
      {links.slice(0, 2).map(([href, label]) => <a href={href} key={href}>{label}</a>)}
      <button className="is-active" type="button" onClick={() => {setMenuOpen(false);onHome();}}>{zh ? "游戏大厅" : "Game lounge"}</button>
      <small className="wt-more-label">{zh ? "更多" : "More"}</small>
      {links.slice(2).map(([href, label]) => <a href={href} key={href}>{label}</a>)}
      <p>{zh ? "同一个账户，同一份 ACU 账本。" : "One account. One ACU ledger."}</p>
    </nav>
    <div className="wt-game-workspace">{children}</div>
  </div>;
}
