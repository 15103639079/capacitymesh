// 游戏大厅只消费 weavetoken 的同源会话，不提供第二套登录入口。
// 未登录时回到平台完成认证；成功后平台通过 return=/game/ 自动带回。

import { motion } from "motion/react";
import { useAcu, formatAcu } from "./store";
import { AcuError } from "./client";

export default function AcuPanel({ lang = "zh" }: { lang?: "zh" | "en" }) {
  const { status, user, balance, error, checking, refresh } = useAcu();
  const t = lang === "zh"
    ? {
        title: "ACU 游戏账户", tagline: "与 weavetoken 共用一个账户",
        balanceLabel: "可用 ACU", refresh: "同步余额", refreshing: "同步中…",
        guestTitle: "未登录也可以先单机练习",
        guestHint: "三款游戏的单机练习可直接进入；ACU 好友房需要复用平台账户，登录后会自动回到游戏大厅并读取同一个余额和审计账本。",
        platformLogin: "登录后开 ACU 好友房", sessionError: "暂时无法读取平台会话",
      }
    : {
        title: "ACU game account", tagline: "One account shared with weavetoken",
        balanceLabel: "Available ACU", refresh: "Sync balance", refreshing: "Syncing…",
        guestTitle: "Practice is available as guest",
        guestHint: "Practice opens immediately. ACU private rooms reuse your platform account, then return here with the same balance and audit ledger.",
        platformLogin: "Sign in for ACU rooms", sessionError: "Unable to read the platform session",
      };

  const loginUrl = "/?auth=login&return=%2Fgame%2F";

  return (
    <div className="cm-acu-panel">
      <div className="cm-acu-heading">
        <div className="cm-audit-mark">A</div>
        <div>
          <div className="cm-acu-title">{t.title}</div>
          <div className="cm-acu-tagline">{t.tagline}</div>
        </div>
      </div>

      {status === "loading" || checking ? (
        <div className="cm-acu-loading"><span /><span /><span /></div>
      ) : status === "authed" && user ? (
        <div className="cm-acu-body">
          <div className="cm-balance-block">
            <div className="cm-balance-label">{t.balanceLabel}</div>
            <div className="flex items-baseline gap-2">
              <motion.div key={balance} initial={{ scale: .92, opacity: .4 }} animate={{ scale: 1, opacity: 1 }} className="cm-balance-value">
                {formatAcu(balance)}
              </motion.div>
              <div className="cm-balance-unit">ACU</div>
            </div>
            <div className="cm-account-identity"><strong>{user.display_name}</strong><code>{user.uid}</code></div>
          </div>
          <div className="cm-acu-actions">
            <motion.button whileTap={{ scale: .98 }} className="cm-primary-button flex-1" onClick={() => void refresh()}>
              {checking ? t.refreshing : t.refresh}
            </motion.button>
            <a className="cm-secondary-button" href="/?view=ledger">{lang === "zh" ? "查看平台账本" : "Open platform ledger"}</a>
          </div>
        </div>
      ) : (
        <div className="cm-platform-login">
          <span className="cm-platform-link-line"><i /><i /><i /></span>
          <strong>{t.guestTitle}</strong>
          <p>{error ? t.sessionError : t.guestHint}</p>
          {error && <div className="cm-inline-error">{error}</div>}
          <a className="cm-primary-button" href={loginUrl}>{t.platformLogin}<span>→</span></a>
        </div>
      )}
    </div>
  );
}

export { AcuError };
