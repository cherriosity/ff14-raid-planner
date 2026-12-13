/** 戰鬥視窗的 ACT 連線：把 OverlayPlugin 事件轉給戰鬥狀態；斷線時所有手動操作照常可用。 */
import { useEffect, useRef, useState } from 'react';
import { OverlayPluginSource } from '../events/overlayplugin';
import { matchSyncRules } from '../events/syncRules';
import type { ConnectionStatus } from '../events/types';
import type { Plan } from '../model/types';
import { useBattle } from '../store/battleStore';

export interface ActState {
  status: ConnectionStatus;
  detail?: string;
  /** 最近收到的事件（供設定頁顯示） */
  lastEvent?: string;
}

export function useActConnection(enabled: boolean, wsUrl: string, plan: Plan | null): ActState {
  const [state, setState] = useState<ActState>({ status: 'disconnected' });
  const planRef = useRef(plan);
  planRef.current = plan;

  useEffect(() => {
    if (!enabled) {
      setState({ status: 'unavailable', detail: '已停用 ACT 連線' });
      return;
    }
    const fired = new Set<string>();
    const label = { combatStart: '戰鬥開始', wipe: '滅團', combatEnd: '戰鬥結束', sync: '時間校正', phase: '轉階段' };
    const apply = (e: Parameters<ReturnType<typeof useBattle.getState>['applyEvent']>[0]) => {
      if (e.type === 'combatStart' || e.type === 'wipe') fired.clear();
      useBattle.getState().applyEvent(e);
      setState((s) => ({ ...s, lastEvent: `${new Date().toLocaleTimeString('zh-TW')} ${label[e.type]}` }));
    };
    const source = new OverlayPluginSource(wsUrl || null, (_line, raw) => {
      const rules = planRef.current?.syncRules ?? [];
      if (rules.length === 0) return;
      const ev = matchSyncRules(rules, raw, fired);
      if (ev) apply(ev);
    });
    source.connect(apply, (status, detail) => setState((s) => ({ ...s, status, detail })));
    return () => source.disconnect();
  }, [enabled, wsUrl]);

  return state;
}
