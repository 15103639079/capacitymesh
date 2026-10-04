// ACU 账户状态 —— 让大厅和三个游戏共享同一份「游戏积分 = ACU」。
//
// 语义：玩家在 CapacityMesh 的 ACU 余额就是游戏积分。游戏里赢 → 真实 ACU 增加；
//      输 → 减少。跟平台完全通用（同一份账本，同一份余额）。
//
// 这里只管账户状态 + 读写余额的入口。真实的 ACU 资金划转（结算）由 settlement.ts
// 按用户选定的方案（庄家账户 / 玩家互转）落地，避免在状态层写死资金流向。

import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as api from "./client";
import type { AcuUser } from "./client";

export type AcuStatus = "idle" | "loading" | "authed" | "guest" | "error";

export interface AcuState {
  status: AcuStatus;
  user: AcuUser | null;
  /** 可用 ACU —— 就是游戏里的积分 */
  balance: number;
  error: string | null;
  /** 会话保持中，网络故障不清除登录态（对应 CapacityMesh 文案：keep signed-in） */
  checking: boolean;

  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string, displayName?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  /** 结算后就地更新余额（乐观更新），避免每次整页刷新 */
  applyDelta: (delta: number) => void;
  setBalance: (n: number) => void;
}

const Ctx = createContext<AcuState | null>(null);

export function AcuProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AcuStatus>("loading");
  const [user, setUser] = useState<AcuUser | null>(null);
  const [balance, setBalanceState] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const refresh = useCallback(async () => {
    setChecking(true);
    try {
      const meRes = await api.me();
      setUser(meRes.user);
      const led = await api.ledger();
      setBalanceState(api.availableBalance(led));
      setStatus("authed");
      setError(null);
    } catch (e) {
      // 未登录是正常状态（guest），网络故障保留错误但不清账户
      if (e instanceof api.AcuError && (e.status === 401 || e.code === "AUTH_REQUIRED")) {
        setUser(null);
        setBalanceState(0);
        setStatus("guest");
        setError(null);
      } else {
        setStatus((prev) => (prev === "authed" ? "authed" : "error"));
        setError(e instanceof Error ? e.message : "连接 CapacityMesh 失败");
      }
    } finally {
      setChecking(false);
    }
  }, []);

  // 启动时尝试恢复已有会话（cm_session cookie）
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    setChecking(true);
    try {
      await api.login(email, password);
      await refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "登录失败");
      return false;
    } finally {
      setChecking(false);
    }
  }, [refresh]);

  const register = useCallback(async (email: string, password: string, displayName?: string) => {
    setChecking(true);
    try {
      await api.register(email, password, displayName);
      await refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "注册失败");
      return false;
    } finally {
      setChecking(false);
    }
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      /* 本地登出优先 */
    }
    setUser(null);
    setBalanceState(0);
    setStatus("guest");
    setError(null);
  }, []);

  const applyDelta = useCallback((delta: number) => {
    setBalanceState((b) => Math.max(0, Math.trunc(b + delta)));
  }, []);

  const value = useMemo<AcuState>(
    () => ({
      status,
      user,
      balance,
      error,
      checking,
      login,
      register,
      logout,
      refresh,
      applyDelta,
      setBalance: (n: number) => setBalanceState(Math.trunc(n)),
    }),
    [status, user, balance, error, checking, login, register, logout, refresh, applyDelta]
  );

  return createElement(Ctx.Provider, { value }, children);
}

export function useAcu(): AcuState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAcu 必须在 <AcuProvider> 内使用");
  return ctx;
}

/** 便捷：格式化 ACU 整数为带千分位的积分显示 */
export function formatAcu(n: number): string {
  return Math.trunc(n).toLocaleString("en-US");
}
