// 游戏大厅只消费 CapacityMesh 的同源会话，不提供第二套登录入口。
// 未登录时回到平台完成认证；成功后平台通过 return=/game/ 自动带回。

import { motion } from "motion/react";
import { useAcu, formatAcu } from "./store";
import { AcuError } from "./client";

export default function AcuPanel({ lang = "zh" }: { lang?: "zh" | "en" }) {
  const { status, user, balance, error, checking, refresh } = useAcu();
  const t = lang === "zh"
    ? {
        title: "ACU 游戏账户", tagline: "与 CapacityMesh 共用一个账户",
        balanceLabel: "可用 ACU", refresh: "同步余额", refreshing: "同步中…",
        guestTitle: "请先在 CapacityMesh 登录",
        guestHint: "游戏不保存第二套账号。登录平台后会自动回到这里，并读取同一个 ACU 余额和审计账本。",
        platformLogin: "返回平台登录", sessionError: "暂时无法读取平台会话",
      }
    : {
        title: "ACU game account", tagline: "One account shared with CapacityMesh",
        balanceLabel: "Available ACU", refresh: "Sync balance", refreshing: "Syncing…",
        guestTitle: "Sign in through CapacityMesh",
        guestHint: "The game stores no second account. After platform sign-in, you return here with the same ACU balance and audit ledger.",
        platformLogin: "Sign in on platform", sessionError: "Unable to read the platform session",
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
