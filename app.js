const modalBackdrop = document.querySelector('#modal-backdrop');
const modalTitle = document.querySelector('#modal-title');
const modalKicker = document.querySelector('#modal-kicker');
const modalCopy = document.querySelector('#modal-copy');
const modalSuccess = document.querySelector('#modal-success');
const modalSuccessTitle = modalSuccess.querySelector('h3');
const modalSuccessCopy = modalSuccess.querySelector('p');
const modalSuccessButton = modalSuccess.querySelector('button');
const toast = document.querySelector('#toast');
const routerButton = document.querySelector('#run-router');
const qualityRange = document.querySelector('#quality-range');
const qualityOutput = document.querySelector('#quality-output');
const routeResult = document.querySelector('#route-result');
const settingInputs = document.querySelectorAll('[data-setting]');
const storage = (() => {
  try { return window.localStorage; } catch { return null; }
})();
const languageSelect = document.querySelector('#language-select');
const themeToggle = document.querySelector('#theme-toggle');
const themeMeta = document.querySelector('#theme-color-meta');
const contributionForm = document.querySelector('#contribution-form');
const contributionProvider = document.querySelector('#contribution-provider');
const contributionModel = document.querySelector('#contribution-model');
const contributionApiKey = document.querySelector('#contribution-api-key');
const contributionTimezone = document.querySelector('#contribution-timezone');
const timezonePreview = document.querySelector('#timezone-preview');
const connectorCommand = document.querySelector('#connector-command');
const simulateUsageButton = document.querySelector('#simulate-usage');
const nodeConsole = document.querySelector('#node-console');
const verifiedTokenValue = document.querySelector('#verified-token-value');
const earnedCreditValue = document.querySelector('#earned-credit-value');
const receiptList = document.querySelector('#receipt-list');
const overviewCreditBalance = document.querySelector('#overview-credit-balance');
const topbarAcuBalance = document.querySelector('#topbar-acu-balance');
const ledgerTable = document.querySelector('#ledger-table');
const ledgerFilter = document.querySelector('#ledger-filter');
const transferForm = document.querySelector('#transfer-form');
const transferRecipient = document.querySelector('#transfer-recipient');
const transferAmount = document.querySelector('#transfer-amount');
const transferMemo = document.querySelector('#transfer-memo');
const transferError = document.querySelector('#transfer-error');
const ledgerEarned = document.querySelector('#ledger-earned');
const ledgerVerified = document.querySelector('#ledger-verified');
const ledgerPromotional = document.querySelector('#ledger-promotional');
const ledgerSpent = document.querySelector('#ledger-spent');
const ledgerReserved = document.querySelector('#ledger-reserved');
const ledgerBalance = document.querySelector('#ledger-balance');
const routePrompt = document.querySelector('#route-prompt');
const pauseCredentialButton = document.querySelector('#pause-credential');
const accessKeyOutput = document.querySelector('#api-key-output');
const accessKeyValue = document.querySelector('#access-key-value');
const accessKeyList = document.querySelector('#access-key-list');
const overviewCapacityValue = document.querySelector('#overview-capacity-value');
const overviewCapacityMeta = document.querySelector('#overview-capacity-meta');
const overviewNodeCount = document.querySelector('#overview-node-count');
const overviewUsedTokens = document.querySelector('#overview-used-tokens');
const overviewTotalCapacity = document.querySelector('#overview-total-capacity');
const overviewLastSynced = document.querySelector('#overview-last-synced');
const overviewUtilization = document.querySelector('#overview-utilization');
const overviewUtilizationCopy = document.querySelector('#overview-utilization-copy');
const overviewUsedLegend = document.querySelector('#overview-used-legend');
const overviewAvailableLegend = document.querySelector('#overview-available-legend');
const overviewModelGrid = document.querySelector('#overview-model-grid');
const reserveRemainingValue = document.querySelector('#reserve-remaining-value');
const reserveMeterFill = document.querySelector('#reserve-meter-fill');
const reserveHealthTime = document.querySelector('#reserve-health-time');
const reserveOutstanding = document.querySelector('#reserve-outstanding');
const reserveRedeemable = document.querySelector('#reserve-redeemable');
const reserveVerified = document.querySelector('#reserve-verified');
const reservePromotional = document.querySelector('#reserve-promotional');
const reservePoolTable = document.querySelector('#reserve-pool-table');
const rateVersion = document.querySelector('#rate-version');
const rateTokenInput = document.querySelector('#rate-token-input');
const rateModelSelect = document.querySelector('#rate-model-select');
const rateConversionOutput = document.querySelector('#rate-conversion-output');
const rateTable = document.querySelector('#rate-table');
const rateProviderFilter = document.querySelector('#rate-provider-filter');
const rateCatalogCount = document.querySelector('#rate-catalog-count');
const rateCatalogScope = document.querySelector('#rate-catalog-scope');
const planCatalogElement = document.querySelector('#plan-catalog');
const planCatalogCount = document.querySelector('#plan-catalog-count');
const consumerModelSelect = document.querySelector('#consumer-model-select');
const consumerModelStatus = document.querySelector('#consumer-model-status');
const consumerApiExample = document.querySelector('#consumer-api-example');
const membersNavLabel = document.querySelector('#members-nav-label');
const companyViewKicker = document.querySelector('#company-view-kicker');
const companyViewTitle = document.querySelector('#company-view-title');
const memberAccessCopy = document.querySelector('#member-access-copy');
const ownerRoleBadge = document.querySelector('#owner-role-badge');
const companyDashboard = document.querySelector('#company-dashboard');
const companyOwnerEmail = document.querySelector('#company-owner-email');
const companyUserCount = document.querySelector('#company-user-count');
const companyReserveTotal = document.querySelector('#company-reserve-total');
const companyPromoLiability = document.querySelector('#company-promo-liability');
const companyNodeCount = document.querySelector('#company-node-count');
const companyOverviewTime = document.querySelector('#company-overview-time');
const companyPoolTable = document.querySelector('#company-pool-table');
const timeShiftLiveList = document.querySelector('#time-shift-live-list');
const workspaceLabel = document.querySelector('#workspace-label');
const breadcrumbAccount = document.querySelector('#breadcrumb-account');
const userAccountLabel = document.querySelector('#user-account-label');
const userAccountRole = document.querySelector('#user-account-role');
const userAvatar = document.querySelector('#user-avatar');
const overviewDate = document.querySelector('#overview-date');
const proMembershipCard = document.querySelector('#pro-membership-card');
const proCheckoutButton = document.querySelector('#pro-checkout');
const proStatus = document.querySelector('#pro-status');
// 回环地址用于本地联调；公网账户和清算仍要求 HTTPS。
const localPreviewMode = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
const productionMode = window.location.protocol === 'https:' || localPreviewMode;
document.querySelectorAll('.api-endpoint code').forEach(element => { element.textContent = `${window.location.origin}/v1`; });
const rememberedUserKey = 'capacitymesh:last-user';
let currentUser = (() => {
  try { return JSON.parse(storage?.getItem(rememberedUserKey) || 'null'); } catch { return null; }
})();
let hostedCredentials = [];
let accessKeys = [];
let availablePools = new Map();
let reserveHealth = null;
let companyOverview = null;
let modelRates = [];
let mediaRates = [];
let modelCatalog = [];
let planCatalog = [];
let rateMetadata = null;

function rememberUser(user) {
  currentUser = user || null;
  try {
    if (currentUser) storage?.setItem(rememberedUserKey, JSON.stringify({ id: currentUser.id, uid: currentUser.uid, email: currentUser.email, phone: currentUser.phone || '', role: currentUser.role || 'member', display_name: currentUser.display_name || '', avatar_color: currentUser.avatar_color || '', avatar_data: currentUser.avatar_data || '', membership: currentUser.membership || { plan: 'free', status: 'inactive' } }));
    else storage?.removeItem(rememberedUserKey);
  } catch { /* Cookie remains authoritative when local storage is unavailable. */ }
}

async function apiRequest(path, options = {}) {
  if (!productionMode) throw Object.assign(new Error('生产账户和清算只能通过 HTTPS 使用'), { code: 'HTTPS_REQUIRED' });
  const response = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error?.message || `请求失败 (${response.status})`);
    error.code = payload.error?.code || 'REQUEST_FAILED';
    error.status = response.status;
    throw error;
  }
  return payload;
}

const i18n = {
  'zh-CN': {
    navOverview:'总览',navPools:'共享池',navLedger:'使用账本',navRouting:'智能路由',navMembers:'成员与权限',navProviders:'供应商连接',navSettings:'规则设置',demoData:'演示数据',addCredit:'添加额度',heroTitle:'让每一枚 token<br /><em>都有下一站。</em>',heroCopy:'把团队闲置的模型额度放进一个可控的共享池，按需分配、全程留痕。',howItWorks:'看它怎么运作',createPool:'创建共享池',availableQuota:'共享池可用额度',running:'运行中',utilization:'本周额度利用率',modelMix:'模型额度分布',manageModels:'管理模型',recentActivity:'最近活动',viewAll:'查看全部',safety:'安全边界',safetyCopy:'每次调用都经过额度校验与审计，成员只能使用被授予的模型和额度。',noPasswords:'不托管模型账号密码',expiryAlerts:'额度到期前提醒',withdrawAnytime:'成员可随时撤回',viewRules:'查看规则设置',complianceTitle:'关于合规使用',complianceCopy:'weavetoken 只记录你已授权的额度，不绕过供应商的速率、时间或账户限制。接入前请确认你拥有相应 API / 套餐的共享权限。',routingTitle:'把每次调用，送到最合适的额度。',routingCopy:'根据任务难度、模型价格和到期时间，自动给出一个“够用且不浪费”的选择。',strategySimulator:'策略模拟器',describeTask:'描述这次任务',taskType:'任务类型',taskChat:'日常问答',taskCode:'代码生成 / 调试',taskLong:'长文总结',taskBatch:'批量处理',quality:'质量要求',qualitySave:'省资源',qualityBalanced:'平衡',qualityHigh:'高质量',expiryFirst:'优先消耗即将重置的额度',expiryFirstCopy:'在不影响质量的前提下减少过期浪费',calculate:'计算最省方案',resourceRules:'当前省资源规则',editRules:'编辑规则',ruleExpiry:'先用快到期额度',ruleCheap:'简单任务不调用旗舰模型',ruleBudget:'预算到线自动暂停',enabled:'已开启',timeShiftTitle:'让时区接力，而不是让额度闲置。',demoSchedule:'演示排班',timeShiftCopy:'系统根据成员的活跃时段，把请求交给“此刻正在休息但允许共享”的额度。个人优先级永远高于共享接力。',bestRelay:'当前最佳接力'
  },
  en: {
    navOverview:'Overview',navPools:'Shared pools',navLedger:'Usage ledger',navRouting:'Smart routing',navMembers:'Members & access',navProviders:'Provider connections',navSettings:'Policy settings',demoData:'Demo data',addCredit:'Add quota',heroTitle:'Give every token<br /><em>a next destination.</em>',heroCopy:"Place your team's idle model quota in a controlled pool—allocate on demand with a complete audit trail.",howItWorks:'How it works',createPool:'Create shared pool',availableQuota:'Available shared quota',running:'Running',utilization:'Weekly utilization',modelMix:'Model quota mix',manageModels:'Manage models',recentActivity:'Recent activity',viewAll:'View all',safety:'Safety boundaries',safetyCopy:'Every request is quota-checked and audited. Members can only use approved models and allocations.',noPasswords:'No model account passwords stored',expiryAlerts:'Alerts before quota expires',withdrawAnytime:'Members can withdraw anytime',viewRules:'View policy settings',complianceTitle:'Compliant use',complianceCopy:'weavetoken only tracks quota you authorize. It does not bypass provider rate, time, or account limits. Confirm that your API or plan permits sharing before connecting.',routingTitle:'Send every request to the right quota.',routingCopy:'Use task difficulty, model price, and expiry time to find a choice that is capable without wasting resources.',strategySimulator:'Strategy simulator',describeTask:'Describe this task',taskType:'Task type',taskChat:'Everyday Q&A',taskCode:'Code generation / debugging',taskLong:'Long-form summary',taskBatch:'Batch processing',quality:'Quality',qualitySave:'Save resources',qualityBalanced:'Balanced',qualityHigh:'High quality',expiryFirst:'Use soon-to-reset quota first',expiryFirstCopy:'Reduce expiry waste without lowering quality',calculate:'Calculate best route',resourceRules:'Current efficiency rules',editRules:'Edit rules',ruleExpiry:'Use expiring quota first',ruleCheap:'Keep simple tasks off flagship models',ruleBudget:'Pause automatically at budget limit',enabled:'Enabled',timeShiftTitle:'Let time zones relay—not quota sit idle.',demoSchedule:'Demo schedule',timeShiftCopy:'Requests can use authorized quota from members who are currently inactive. Personal priority always comes before shared relays.',bestRelay:'Best relay now'
  },
  'zh-TW': {
    navOverview:'總覽',navPools:'共享池',navLedger:'使用帳本',navRouting:'智慧路由',navMembers:'成員與權限',navProviders:'供應商連線',navSettings:'規則設定',demoData:'示範資料',addCredit:'新增額度',heroTitle:'讓每一枚 token<br /><em>都有下一站。</em>',heroCopy:'把團隊閒置的模型額度放進可控的共享池，按需分配、全程留痕。',howItWorks:'查看運作方式',createPool:'建立共享池',availableQuota:'共享池可用額度',running:'運行中',utilization:'本週額度使用率',modelMix:'模型額度分布',manageModels:'管理模型',recentActivity:'最近活動',viewAll:'查看全部',safety:'安全邊界',safetyCopy:'每次呼叫都經過額度驗證與稽核，成員只能使用已授權的模型和額度。',noPasswords:'不代管模型帳號密碼',expiryAlerts:'額度到期前提醒',withdrawAnytime:'成員可隨時撤回',viewRules:'查看規則設定',routingTitle:'把每次呼叫，送到最合適的額度。',routingCopy:'依照任務難度、模型價格和到期時間，找出夠用且不浪費的選擇。',describeTask:'描述這次任務',taskType:'任務類型',quality:'品質要求',calculate:'計算最佳路由',resourceRules:'目前省資源規則',editRules:'編輯規則',enabled:'已開啟',timeShiftTitle:'讓時區接力，而不是讓額度閒置。',demoSchedule:'示範排班',bestRelay:'目前最佳接力'
  },
  ja: {
    navOverview:'概要',navPools:'共有プール',navLedger:'利用台帳',navRouting:'スマートルーティング',navMembers:'メンバーと権限',navProviders:'プロバイダー接続',navSettings:'ルール設定',demoData:'デモデータ',addCredit:'枠を追加',heroTitle:'すべての token に<br /><em>次の行き先を。</em>',heroCopy:'チームで余っているモデル枠を管理可能な共有プールへ。必要に応じて配分し、履歴を残します。',howItWorks:'仕組みを見る',createPool:'共有プールを作成',availableQuota:'共有可能な枠',running:'稼働中',utilization:'今週の利用率',modelMix:'モデル枠の内訳',manageModels:'モデルを管理',recentActivity:'最近のアクティビティ',viewAll:'すべて表示',safety:'安全の境界',safetyCopy:'すべてのリクエストを枠確認・監査し、許可されたモデルと枠のみ利用できます。',noPasswords:'アカウントのパスワードを保存しない',expiryAlerts:'期限前に通知',withdrawAnytime:'いつでも共有を解除',viewRules:'ルール設定を見る',routingTitle:'各リクエストを最適な枠へ。',routingCopy:'難易度、価格、期限から、十分な品質で無駄のない選択を提案します。',strategySimulator:'戦略シミュレーター',describeTask:'タスクを説明',taskType:'タスクの種類',taskChat:'日常の質問',taskCode:'コード生成 / デバッグ',taskLong:'長文要約',taskBatch:'一括処理',quality:'品質',qualitySave:'節約',qualityBalanced:'バランス',qualityHigh:'高品質',expiryFirst:'期限が近い枠を優先',expiryFirstCopy:'品質を保ちながら失効を削減',calculate:'最適ルートを計算',resourceRules:'現在の節約ルール',editRules:'ルールを編集',enabled:'有効',timeShiftTitle:'タイムゾーンでつなぎ、枠を眠らせない。',demoSchedule:'デモスケジュール',bestRelay:'現在の最適リレー'
  },
  ko: {
    navOverview:'개요',navPools:'공유 풀',navLedger:'사용 원장',navRouting:'스마트 라우팅',navMembers:'구성원 및 권한',navProviders:'공급자 연결',navSettings:'규칙 설정',demoData:'데모 데이터',addCredit:'할당량 추가',heroTitle:'모든 token에<br /><em>다음 목적지를.</em>',heroCopy:'팀의 유휴 모델 할당량을 통제 가능한 공유 풀에 넣고 필요에 따라 배분하며 기록을 남깁니다.',howItWorks:'작동 방식',createPool:'공유 풀 만들기',availableQuota:'사용 가능한 공유 할당량',running:'실행 중',utilization:'주간 사용률',modelMix:'모델 할당량 구성',manageModels:'모델 관리',recentActivity:'최근 활동',viewAll:'모두 보기',safety:'안전 경계',safetyCopy:'모든 요청은 할당량 검사와 감사를 거치며 승인된 모델과 한도만 사용할 수 있습니다.',noPasswords:'계정 비밀번호를 보관하지 않음',expiryAlerts:'만료 전 알림',withdrawAnytime:'언제든 공유 철회',viewRules:'규칙 설정 보기',routingTitle:'각 요청을 가장 알맞은 할당량으로.',routingCopy:'작업 난이도, 모델 가격, 만료 시간을 함께 고려해 낭비 없는 선택을 제안합니다.',strategySimulator:'전략 시뮬레이터',describeTask:'작업 설명',taskType:'작업 유형',taskChat:'일상 질문',taskCode:'코드 생성 / 디버깅',taskLong:'긴 문서 요약',taskBatch:'일괄 처리',quality:'품질',qualitySave:'자원 절약',qualityBalanced:'균형',qualityHigh:'고품질',expiryFirst:'곧 초기화될 할당량 우선',expiryFirstCopy:'품질 저하 없이 만료 낭비 감소',calculate:'최적 경로 계산',resourceRules:'현재 절약 규칙',editRules:'규칙 편집',enabled:'사용 중',timeShiftTitle:'시간대가 이어받고, 할당량은 쉬지 않게.',demoSchedule:'데모 일정',bestRelay:'현재 최적 릴레이'
  },
  de: {
    navOverview:'Übersicht',navPools:'Gemeinsame Pools',navLedger:'Nutzungsbuch',navRouting:'Intelligentes Routing',navMembers:'Mitglieder & Rechte',navProviders:'Anbieter verbinden',navSettings:'Regeln',demoData:'Demodaten',addCredit:'Kontingent hinzufügen',heroTitle:'Jeder Token bekommt<br /><em>sein nächstes Ziel.</em>',heroCopy:'Ungenutzte Modellkontingente des Teams kontrolliert bündeln, bedarfsgerecht verteilen und vollständig protokollieren.',howItWorks:'So funktioniert es',createPool:'Pool erstellen',availableQuota:'Verfügbares Pool-Kontingent',running:'Aktiv',utilization:'Wöchentliche Auslastung',modelMix:'Modellkontingente',manageModels:'Modelle verwalten',recentActivity:'Letzte Aktivitäten',viewAll:'Alle anzeigen',safety:'Sicherheitsgrenzen',safetyCopy:'Jede Anfrage wird geprüft und protokolliert. Mitglieder nutzen nur freigegebene Modelle und Kontingente.',noPasswords:'Keine Kontopasswörter gespeichert',expiryAlerts:'Warnung vor Ablauf',withdrawAnytime:'Jederzeit widerrufbar',viewRules:'Regeln anzeigen',routingTitle:'Jede Anfrage zum passenden Kontingent.',routingCopy:'Aufgabe, Preis und Ablaufzeit bestimmen die sparsamste geeignete Route.',describeTask:'Aufgabe beschreiben',taskType:'Aufgabentyp',quality:'Qualität',calculate:'Beste Route berechnen',resourceRules:'Aktuelle Sparregeln',editRules:'Regeln bearbeiten',enabled:'Aktiv',timeShiftTitle:'Zeitzonen übernehmen, Kontingente bleiben aktiv.',demoSchedule:'Demo-Zeitplan',bestRelay:'Beste Übergabe jetzt'
  },
  fr: {
    navOverview:'Vue d’ensemble',navPools:'Pools partagés',navLedger:'Registre d’usage',navRouting:'Routage intelligent',navMembers:'Membres et accès',navProviders:'Connexions fournisseurs',navSettings:'Règles',demoData:'Données de démo',addCredit:'Ajouter un quota',heroTitle:'Chaque token mérite<br /><em>une prochaine destination.</em>',heroCopy:'Regroupez les quotas inutilisés de l’équipe, répartissez-les à la demande et gardez une trace complète.',howItWorks:'Voir le fonctionnement',createPool:'Créer un pool',availableQuota:'Quota partagé disponible',running:'Actif',utilization:'Utilisation hebdomadaire',modelMix:'Répartition par modèle',manageModels:'Gérer les modèles',recentActivity:'Activité récente',viewAll:'Tout voir',safety:'Limites de sécurité',safetyCopy:'Chaque requête est contrôlée et auditée. Les membres n’utilisent que les modèles et quotas autorisés.',noPasswords:'Aucun mot de passe stocké',expiryAlerts:'Alerte avant expiration',withdrawAnytime:'Retrait à tout moment',viewRules:'Voir les règles',routingTitle:'Chaque requête vers le bon quota.',routingCopy:'La difficulté, le prix et l’expiration déterminent une route suffisante sans gaspillage.',describeTask:'Décrire la tâche',taskType:'Type de tâche',quality:'Qualité',calculate:'Calculer la meilleure route',resourceRules:'Règles d’économie actuelles',editRules:'Modifier les règles',enabled:'Activé',timeShiftTitle:'Les fuseaux horaires se relaient, les quotas restent utiles.',demoSchedule:'Planning démo',bestRelay:'Meilleur relais actuel'
  },
  es: {
    navOverview:'Resumen',navPools:'Fondos compartidos',navLedger:'Registro de uso',navRouting:'Enrutamiento inteligente',navMembers:'Miembros y acceso',navProviders:'Conexiones de proveedores',navSettings:'Reglas',demoData:'Datos de demostración',addCredit:'Añadir cuota',heroTitle:'Cada token merece<br /><em>un próximo destino.</em>',heroCopy:'Agrupa la cuota sin usar del equipo, repártela cuando haga falta y conserva un registro completo.',howItWorks:'Cómo funciona',createPool:'Crear fondo',availableQuota:'Cuota compartida disponible',running:'Activo',utilization:'Uso semanal',modelMix:'Distribución por modelo',manageModels:'Gestionar modelos',recentActivity:'Actividad reciente',viewAll:'Ver todo',safety:'Límites de seguridad',safetyCopy:'Cada solicitud se valida y audita. Los miembros solo usan modelos y cuotas autorizados.',noPasswords:'No se guardan contraseñas',expiryAlerts:'Avisos antes de vencer',withdrawAnytime:'Retirada en cualquier momento',viewRules:'Ver reglas',routingTitle:'Cada solicitud a la cuota adecuada.',routingCopy:'La dificultad, el precio y el vencimiento determinan una ruta suficiente sin desperdicio.',describeTask:'Describe la tarea',taskType:'Tipo de tarea',quality:'Calidad',calculate:'Calcular mejor ruta',resourceRules:'Reglas de ahorro actuales',editRules:'Editar reglas',enabled:'Activo',timeShiftTitle:'Los husos horarios se relevan y la cuota no queda ociosa.',demoSchedule:'Horario de demostración',bestRelay:'Mejor relevo ahora'
  },
  pt: {
    navOverview:'Visão geral',navPools:'Pools compartilhados',navLedger:'Registro de uso',navRouting:'Roteamento inteligente',navMembers:'Membros e acesso',navProviders:'Conexões de provedores',navSettings:'Regras',demoData:'Dados de demonstração',addCredit:'Adicionar cota',heroTitle:'Cada token merece<br /><em>um próximo destino.</em>',heroCopy:'Reúna a cota ociosa da equipe, distribua sob demanda e mantenha um histórico completo.',howItWorks:'Como funciona',createPool:'Criar pool',availableQuota:'Cota compartilhada disponível',running:'Ativo',utilization:'Uso semanal',modelMix:'Distribuição por modelo',manageModels:'Gerenciar modelos',recentActivity:'Atividade recente',viewAll:'Ver tudo',safety:'Limites de segurança',safetyCopy:'Cada solicitação é verificada e auditada. Os membros usam apenas modelos e cotas autorizados.',noPasswords:'Sem armazenar senhas',expiryAlerts:'Avisos antes do vencimento',withdrawAnytime:'Retirada a qualquer momento',viewRules:'Ver regras',routingTitle:'Cada solicitação para a cota certa.',routingCopy:'Dificuldade, preço e vencimento definem uma rota adequada sem desperdício.',describeTask:'Descreva a tarefa',taskType:'Tipo de tarefa',quality:'Qualidade',calculate:'Calcular melhor rota',resourceRules:'Regras atuais de economia',editRules:'Editar regras',enabled:'Ativo',timeShiftTitle:'Os fusos se revezam e a cota não fica ociosa.',demoSchedule:'Agenda de demonstração',bestRelay:'Melhor revezamento agora'
  },
  it: {
    navOverview:'Panoramica',navPools:'Pool condivisi',navLedger:'Registro utilizzo',navRouting:'Instradamento intelligente',navMembers:'Membri e accessi',navProviders:'Connessioni provider',navSettings:'Regole',demoData:'Dati dimostrativi',addCredit:'Aggiungi quota',heroTitle:'Ogni token merita<br /><em>una prossima destinazione.</em>',heroCopy:'Riunisci le quote inutilizzate del team, assegnale su richiesta e conserva una traccia completa.',howItWorks:'Come funziona',createPool:'Crea pool',availableQuota:'Quota condivisa disponibile',running:'Attivo',utilization:'Utilizzo settimanale',modelMix:'Distribuzione per modello',manageModels:'Gestisci modelli',recentActivity:'Attività recente',viewAll:'Vedi tutto',safety:'Limiti di sicurezza',safetyCopy:'Ogni richiesta viene verificata e registrata. I membri usano solo modelli e quote autorizzati.',noPasswords:'Nessuna password archiviata',expiryAlerts:'Avvisi prima della scadenza',withdrawAnytime:'Revoca in qualsiasi momento',viewRules:'Vedi regole',routingTitle:'Ogni richiesta alla quota più adatta.',routingCopy:'Difficoltà, prezzo e scadenza determinano una rotta adeguata senza sprechi.',describeTask:'Descrivi il compito',taskType:'Tipo di compito',quality:'Qualità',calculate:'Calcola rotta migliore',resourceRules:'Regole di risparmio attuali',editRules:'Modifica regole',enabled:'Attivo',timeShiftTitle:'I fusi orari si alternano e la quota non resta inattiva.',demoSchedule:'Programma demo',bestRelay:'Miglior passaggio ora'
  }
};

Object.assign(i18n['zh-CN'], {operationsBudgetType:'官方活动预算',operationsInType:'官方活动奖励',operationsOutType:'官方活动发放'});
Object.assign(i18n.en, {operationsBudgetType:'Official activity budget',operationsInType:'Activity reward',operationsOutType:'Activity payout'});
Object.assign(i18n['zh-CN'], { recommendedRoute:'推荐路由',match:'匹配度',remainingQuota:'剩余额度',estimatedCost:'本次预估成本',meetsQuality:'能力满足质量要求',useExpiry:'优先消耗即将重置的额度',lowestCost:'按最低成本排序',estimatedUse:'预计消耗',estimatedSave:'预计比直接使用 GPT-4o 节省',routeReady:'正式接入后，这条策略会在每次调用前自动执行。',settingOn:'规则已开启',settingOff:'规则已关闭',routeGenerated:'已生成省资源路由',equivalentTo:'折合约',modelValue:'的模型调用价值',vsLastWeek:'vs 上周',lastSynced:'最后同步 · 2 分钟前',doingWell:'表现不错',reallocatable:'还有 51.4M token<br />可以被重新分配。',used:'已使用',unallocated:'待分配',availableTokens:'可用 token',reset:'重置' });
Object.assign(i18n.en, { recommendedRoute:'Recommended route',match:'Match',remainingQuota:'Remaining quota',estimatedCost:'Estimated request cost',meetsQuality:'Capability meets the quality target',useExpiry:'Prioritizing quota that resets soon',lowestCost:'Sorted by lowest cost',estimatedUse:'Estimated usage',estimatedSave:'Estimated saving vs. GPT-4o',routeReady:'After provider integration, this policy will run before every request.',settingOn:'Policy enabled',settingOff:'Policy disabled',routeGenerated:'Efficient route generated',equivalentTo:'Equivalent to',modelValue:'in model usage value',vsLastWeek:'vs last week',lastSynced:'Last synced · 2 min ago',doingWell:'On track',reallocatable:'51.4M tokens remain<br />available for reallocation.',used:'Used',unallocated:'Unallocated',availableTokens:'available tokens',reset:'Resets' });
Object.assign(i18n['zh-TW'], { equivalentTo:'約等於',modelValue:'的模型使用價值',vsLastWeek:'vs 上週',lastSynced:'最後同步 · 2 分鐘前',doingWell:'表現不錯',reallocatable:'還有 51.4M token<br />可以重新分配。',used:'已使用',unallocated:'待分配',availableTokens:'可用 token',reset:'重置' });
Object.assign(i18n.ja, { equivalentTo:'約',modelValue:'のモデル利用価値',vsLastWeek:'先週比',lastSynced:'最終同期 · 2分前',doingWell:'順調です',reallocatable:'51.4M tokenを<br />再配分できます。',used:'使用済み',unallocated:'未配分',availableTokens:'利用可能 token',reset:'リセット' });
Object.assign(i18n.ko, { equivalentTo:'약',modelValue:'의 모델 사용 가치',vsLastWeek:'지난주 대비',lastSynced:'마지막 동기화 · 2분 전',doingWell:'순조롭습니다',reallocatable:'51.4M token을<br />재배분할 수 있습니다.',used:'사용됨',unallocated:'미배정',availableTokens:'사용 가능 token',reset:'초기화' });
Object.assign(i18n.de, { equivalentTo:'Entspricht',modelValue:'Modellnutzungswert',vsLastWeek:'ggü. Vorwoche',lastSynced:'Zuletzt synchronisiert · vor 2 Min.',doingWell:'Im Plan',reallocatable:'51,4M Token können<br />neu verteilt werden.',used:'Genutzt',unallocated:'Nicht verteilt',availableTokens:'verfügbare Token',reset:'Reset' });
Object.assign(i18n.fr, { equivalentTo:'Équivaut à',modelValue:'de valeur d’utilisation',vsLastWeek:'vs semaine dernière',lastSynced:'Dernière synchro · il y a 2 min',doingWell:'Dans les temps',reallocatable:'51,4M tokens peuvent<br />être réaffectés.',used:'Utilisé',unallocated:'Non alloué',availableTokens:'tokens disponibles',reset:'Réinitialisation' });
Object.assign(i18n.es, { equivalentTo:'Equivale a',modelValue:'en valor de uso',vsLastWeek:'vs semana anterior',lastSynced:'Última sincronización · hace 2 min',doingWell:'En buen camino',reallocatable:'Quedan 51,4M tokens<br />para reasignar.',used:'Usado',unallocated:'Sin asignar',availableTokens:'tokens disponibles',reset:'Reinicio' });
Object.assign(i18n.pt, { equivalentTo:'Equivale a',modelValue:'em valor de uso',vsLastWeek:'vs semana passada',lastSynced:'Última sincronização · há 2 min',doingWell:'No caminho certo',reallocatable:'51,4M tokens podem<br />ser redistribuídos.',used:'Usado',unallocated:'Não alocado',availableTokens:'tokens disponíveis',reset:'Reinicia' });
Object.assign(i18n.it, { equivalentTo:'Equivale a',modelValue:'in valore di utilizzo',vsLastWeek:'vs settimana scorsa',lastSynced:'Ultima sincronizzazione · 2 min fa',doingWell:'In linea',reallocatable:'51,4M token possono<br />essere riassegnati.',used:'Usato',unallocated:'Non assegnato',availableTokens:'token disponibili',reset:'Ripristino' });

Object.assign(i18n['zh-CN'], {
  brandCaption:'共享额度账本',currentWorkspace:'当前工作区',workspaceName:'Acme 创作组',workspaceNav:'工作台',managementNav:'管理',auditEnabled:'审计模式已开启',userName:'林默',administrator:'管理员',activityAdded:'额度已加入共享池',activityAllocated:'调用额度已分配',activitySynced:'订阅周期已同步',designTeam:'设计组',yesterday:'昨天',system:'系统',synced:'同步',poolsCopy:'把不同模型的额度放在一起，按成员与项目分配。',createFirstPool:'创建第一个共享池',ledgerCopy:'所有额度流转都会留下时间、模型和成员记录。',ledgerPlaceholder:'切换回“总览”即可查看最近三条活动',describeFirst:'先描述任务',routePlaceholder:'系统会把模型能力、单价和剩余周期放在一起计算。',ruleExpiryCopy:'Gemini 额度将在 5 天后重置，适合低风险批量任务。',ruleCheapCopy:'日常问答优先走低成本模型，质量不够再升级。',ruleBudgetCopy:'单个成员或项目达到上限后，先请求管理员批准。',relaySummary:'东京 → 柏林 · 预计可承接 18.4M token',tokyo:'东京',berlin:'柏林',newYork:'纽约',restingShared:'休息 · 可共享',working:'工作中',relaySoon:'即将接力',personalUse:'个人使用',shareWindow:'可共享窗口',membersCopy:'邀请成员，并为每个成员设置模型与额度上限。',inviteMember:'邀请成员',providersCopy:'通过你自己的 API Key 接入供应商，密钥只保存在你的运行环境。',notConnected:'尚未连接',connect:'连接',settingsCopy:'设置成员上限、到期提醒和“个人优先”的共享策略。',personalFirst:'个人额度优先',personalFirstCopy:'每个成员先消耗自己的余额，再使用共享池',allowSharing:'闲置额度允许共享',allowSharingCopy:'仅对明确授权的额度开放，成员可随时撤回',lowBalanceAlert:'额度低于 20% 时提醒',lowBalanceAlertCopy:'向管理员发送提醒',readonlyMembers:'新成员默认只读',readonlyMembersCopy:'需要管理员批准后才能调用',modalAddTitle:'添加一笔额度',modalAddCopy:'填写本次授权额度，系统会记录来源和可用范围。',quotaSource:'额度来源',shareableTokens:'可共享 token 数',confirmShare:'我确认这笔额度允许在当前工作区共享',modalAddSubmit:'确认加入共享池',addedSuccess:'已加入共享池',addedSuccessCopy:'这笔额度已记录，成员可以按规则申请使用。',backOverview:'回到总览',operationComplete:'操作已完成',modalCreateTitle:'创建共享池',modalCreateCopy:'先给共享池一个清晰的边界，之后可以逐步添加模型额度。',modalCreateSubmit:'创建并继续',modalInviteTitle:'邀请一位成员',modalInviteCopy:'成员会收到邀请链接，默认以只读权限加入。',modalInviteSubmit:'生成邀请链接',modalConnectTitle:'连接供应商',modalConnectCopy:'使用你自己的 API Key。密钥不会离开你的运行环境。',modalConnectSubmit:'保存连接',modalHowTitle:'三步让额度流动起来',modalHowCopy:'① 接入你已授权的额度　② 设定成员边界　③ 按需调用并保留完整账本。',flowTitle:'额度如何流动',flowCopy:'授权额度 → 共享池 → 成员 / 项目 → 可追溯账本。每一步都能被管理员看见和撤回。',startUsing:'开始使用',creditUpdated:'额度记录已更新'
});
Object.assign(i18n.en, {
  brandCaption:'Shared quota ledger',currentWorkspace:'Current workspace',workspaceName:'Acme Studio',workspaceNav:'Workspace',managementNav:'Management',auditEnabled:'Audit mode enabled',userName:'Lin Mo',administrator:'Administrator',activityAdded:'Quota added to shared pool',activityAllocated:'Request quota allocated',activitySynced:'Subscription cycle synchronized',designTeam:'Design team',yesterday:'Yesterday',system:'System',synced:'Synced',poolsCopy:'Combine quota from different models and allocate it by member or project.',createFirstPool:'Create your first shared pool',ledgerCopy:'Every quota movement records its time, model, and member.',ledgerPlaceholder:'Return to Overview to see the three latest activities',describeFirst:'Describe the task first',routePlaceholder:'The system will evaluate model capability, price, and remaining cycle.',ruleExpiryCopy:'Gemini quota resets in 5 days and suits low-risk batch work.',ruleCheapCopy:'Everyday questions use lower-cost models first, upgrading only when needed.',ruleBudgetCopy:'When a member or project reaches its limit, administrator approval is required.',relaySummary:'Tokyo → Berlin · estimated capacity 18.4M tokens',tokyo:'Tokyo',berlin:'Berlin',newYork:'New York',restingShared:'Resting · shareable',working:'Working',relaySoon:'Relay soon',personalUse:'Personal use',shareWindow:'Shareable window',membersCopy:'Invite members and set model and quota limits for each person.',inviteMember:'Invite member',providersCopy:'Connect providers with your own API key. The key stays in your runtime environment.',notConnected:'Not connected',connect:'Connect',settingsCopy:'Set member limits, expiry alerts, and personal-first sharing policies.',personalFirst:'Personal quota first',personalFirstCopy:'Each member uses personal balance before the shared pool',allowSharing:'Allow idle quota sharing',allowSharingCopy:'Only explicitly authorized quota is shared and can be withdrawn anytime',lowBalanceAlert:'Alert below 20%',lowBalanceAlertCopy:'Notify workspace administrators',readonlyMembers:'New members are read-only',readonlyMembersCopy:'Administrator approval is required before requests',modalAddTitle:'Add quota',modalAddCopy:'Enter the authorized amount. The system will record its source and scope.',quotaSource:'Quota source',shareableTokens:'Shareable tokens',confirmShare:'I confirm this quota may be shared in the current workspace',modalAddSubmit:'Add to shared pool',addedSuccess:'Added to shared pool',addedSuccessCopy:'This quota is now recorded and members can request it under policy.',backOverview:'Back to overview',operationComplete:'Operation complete',modalCreateTitle:'Create shared pool',modalCreateCopy:'Define a clear boundary first, then add model quota over time.',modalCreateSubmit:'Create and continue',modalInviteTitle:'Invite a member',modalInviteCopy:'The member receives an invite link and joins as read-only by default.',modalInviteSubmit:'Generate invite link',modalConnectTitle:'Connect provider',modalConnectCopy:'Use your own API key. It never leaves your runtime environment.',modalConnectSubmit:'Save connection',modalHowTitle:'Three steps to keep quota moving',modalHowCopy:'1. Connect authorized quota  2. Set member boundaries  3. Route requests and retain a complete ledger.',flowTitle:'How quota flows',flowCopy:'Authorized quota → shared pool → member / project → traceable ledger. Administrators can review and revoke every step.',startUsing:'Start using',creditUpdated:'Quota record updated'
});
Object.assign(i18n['zh-TW'], {
  complianceTitle:'關於合規使用',complianceCopy:'weavetoken 只記錄你已授權的額度，不繞過供應商的速率、時間或帳戶限制。接入前請確認你的 API 或方案允許共享。',strategySimulator:'策略模擬器',taskChat:'日常問答',taskCode:'程式碼生成 / 除錯',taskLong:'長文摘要',taskBatch:'批次處理',qualitySave:'省資源',qualityBalanced:'平衡',qualityHigh:'高品質',expiryFirst:'優先使用即將重置的額度',expiryFirstCopy:'在不影響品質的前提下減少到期浪費',ruleExpiry:'先用快到期額度',ruleCheap:'簡單任務不使用旗艦模型',ruleBudget:'預算到線自動暫停',timeShiftCopy:'系統依照成員的活躍時段，把請求交給「目前休息但允許共享」的額度。個人優先級永遠高於共享接力。',brandCaption:'共享額度帳本',currentWorkspace:'目前工作區',workspaceName:'Acme 創作組',workspaceNav:'工作台',managementNav:'管理',auditEnabled:'稽核模式已開啟',userName:'林默',administrator:'管理員',activityAdded:'額度已加入共享池',activityAllocated:'呼叫額度已分配',activitySynced:'訂閱週期已同步',designTeam:'設計組',yesterday:'昨天',system:'系統',synced:'已同步',poolsCopy:'把不同模型的額度放在一起，按成員與專案分配。',createFirstPool:'建立第一個共享池',ledgerCopy:'所有額度流轉都會留下時間、模型和成員記錄。',ledgerPlaceholder:'切換回「總覽」即可查看最近三筆活動',describeFirst:'先描述任務',routePlaceholder:'系統會綜合計算模型能力、單價和剩餘週期。',ruleExpiryCopy:'Gemini 額度將在 5 天後重置，適合低風險批次任務。',ruleCheapCopy:'日常問答優先使用低成本模型，品質不足時再升級。',ruleBudgetCopy:'單一成員或專案達到上限後，需先取得管理員核准。',relaySummary:'東京 → 柏林 · 預計可承接 18.4M token',tokyo:'東京',berlin:'柏林',newYork:'紐約',restingShared:'休息 · 可共享',working:'工作中',relaySoon:'即將接力',personalUse:'個人使用',shareWindow:'可共享時段',membersCopy:'邀請成員，並為每位成員設定模型與額度上限。',inviteMember:'邀請成員',providersCopy:'使用你自己的 API Key 連接供應商，金鑰只保留在你的執行環境。',notConnected:'尚未連接',connect:'連接',settingsCopy:'設定成員上限、到期提醒和「個人優先」共享策略。',personalFirst:'個人額度優先',personalFirstCopy:'每位成員先使用自己的餘額，再使用共享池',allowSharing:'允許共享閒置額度',allowSharingCopy:'只共享明確授權的額度，成員可隨時撤回',lowBalanceAlert:'額度低於 20% 時提醒',lowBalanceAlertCopy:'通知工作區管理員',readonlyMembers:'新成員預設唯讀',readonlyMembersCopy:'需要管理員核准後才能呼叫',modalAddTitle:'新增額度',modalAddCopy:'填寫本次授權額度，系統會記錄來源和可用範圍。',quotaSource:'額度來源',shareableTokens:'可共享 token 數',confirmShare:'我確認這筆額度可在目前工作區共享',modalAddSubmit:'加入共享池',addedSuccess:'已加入共享池',addedSuccessCopy:'這筆額度已記錄，成員可依規則申請使用。',backOverview:'回到總覽',operationComplete:'操作已完成',modalCreateTitle:'建立共享池',modalCreateCopy:'先為共享池設定清楚的邊界，再逐步加入模型額度。',modalCreateSubmit:'建立並繼續',modalInviteTitle:'邀請一位成員',modalInviteCopy:'成員會收到邀請連結，預設以唯讀權限加入。',modalInviteSubmit:'產生邀請連結',modalConnectTitle:'連接供應商',modalConnectCopy:'使用你自己的 API Key，金鑰不會離開你的執行環境。',modalConnectSubmit:'儲存連接',modalHowTitle:'三步讓額度流動起來',modalHowCopy:'1. 接入已授權額度  2. 設定成員邊界  3. 按需呼叫並保留完整帳本。',flowTitle:'額度如何流動',flowCopy:'授權額度 → 共享池 → 成員 / 專案 → 可追溯帳本。每一步都可由管理員查看和撤回。',startUsing:'開始使用',creditUpdated:'額度記錄已更新',recommendedRoute:'推薦路由',match:'匹配度',remainingQuota:'剩餘額度',estimatedCost:'本次預估成本',meetsQuality:'能力符合品質要求',useExpiry:'優先使用即將重置的額度',lowestCost:'按最低成本排序',estimatedUse:'預計使用',estimatedSave:'預計比直接使用 GPT-4o 節省',routeReady:'正式接入後，這項策略會在每次呼叫前自動執行。',settingOn:'規則已開啟',settingOff:'規則已關閉',routeGenerated:'已產生省資源路由'
});
Object.assign(i18n.ja, {
  complianceTitle:'適正利用について',complianceCopy:'weavetoken は許可された枠だけを記録し、プロバイダーの速度・時間・アカウント制限を回避しません。接続前に API またはプランが共有を許可していることを確認してください。',timeShiftCopy:'メンバーの活動時間に基づき、現在休止中で共有を許可した枠へリクエストを送ります。個人利用は常に共有リレーより優先されます。',ruleExpiry:'期限が近い枠を先に使う',ruleCheap:'簡単なタスクに最上位モデルを使わない',ruleBudget:'予算上限で自動停止',brandCaption:'共有枠台帳',currentWorkspace:'現在のワークスペース',workspaceName:'Acme クリエイティブ',workspaceNav:'ワークスペース',managementNav:'管理',auditEnabled:'監査モード有効',userName:'林黙',administrator:'管理者',activityAdded:'枠を共有プールに追加',activityAllocated:'リクエスト枠を割り当て',activitySynced:'契約サイクルを同期',designTeam:'デザインチーム',yesterday:'昨日',system:'システム',synced:'同期済み',poolsCopy:'異なるモデルの枠をまとめ、メンバーやプロジェクトごとに配分します。',createFirstPool:'最初の共有プールを作成',ledgerCopy:'すべての枠移動に時刻、モデル、メンバーを記録します。',ledgerPlaceholder:'概要に戻ると最新3件のアクティビティを確認できます',describeFirst:'まずタスクを説明',routePlaceholder:'モデル性能、単価、残り期間をまとめて評価します。',ruleExpiryCopy:'Gemini の枠は5日後にリセットされ、低リスクの一括処理に適しています。',ruleCheapCopy:'日常の質問は低コストモデルを優先し、必要な場合だけアップグレードします。',ruleBudgetCopy:'メンバーまたはプロジェクトが上限に達すると、管理者の承認が必要です。',relaySummary:'東京 → ベルリン · 推定処理可能 18.4M token',tokyo:'東京',berlin:'ベルリン',newYork:'ニューヨーク',restingShared:'休止中 · 共有可能',working:'稼働中',relaySoon:'まもなくリレー',personalUse:'個人利用',shareWindow:'共有可能時間',membersCopy:'メンバーを招待し、モデルと枠の上限を設定します。',inviteMember:'メンバーを招待',providersCopy:'自分の API Key でプロバイダーに接続します。キーは実行環境内にだけ保存されます。',notConnected:'未接続',connect:'接続',settingsCopy:'メンバー上限、期限通知、個人優先の共有ルールを設定します。',personalFirst:'個人枠を優先',personalFirstCopy:'各メンバーは共有プールより先に自分の残高を使用します',allowSharing:'余剰枠の共有を許可',allowSharingCopy:'明示的に許可された枠だけを共有し、いつでも解除できます',lowBalanceAlert:'20%未満で通知',lowBalanceAlertCopy:'ワークスペース管理者へ通知します',readonlyMembers:'新規メンバーは閲覧専用',readonlyMembersCopy:'リクエスト前に管理者の承認が必要です',modalAddTitle:'枠を追加',modalAddCopy:'許可する量を入力してください。出所と利用範囲を記録します。',quotaSource:'枠の出所',shareableTokens:'共有可能な token 数',confirmShare:'この枠を現在のワークスペースで共有することを確認します',modalAddSubmit:'共有プールに追加',addedSuccess:'共有プールに追加しました',addedSuccessCopy:'枠が記録され、メンバーはルールに沿って利用申請できます。',backOverview:'概要に戻る',operationComplete:'操作が完了しました',modalCreateTitle:'共有プールを作成',modalCreateCopy:'最初に明確な範囲を設定し、その後モデル枠を追加します。',modalCreateSubmit:'作成して続行',modalInviteTitle:'メンバーを招待',modalInviteCopy:'招待リンクが送られ、既定では閲覧専用で参加します。',modalInviteSubmit:'招待リンクを生成',modalConnectTitle:'プロバイダーに接続',modalConnectCopy:'自分の API Key を使用します。キーは実行環境から外へ出ません。',modalConnectSubmit:'接続を保存',modalHowTitle:'3ステップで枠を循環',modalHowCopy:'1. 許可済み枠を接続  2. メンバー境界を設定  3. リクエストをルーティングして台帳を保持。',flowTitle:'枠の流れ',flowCopy:'許可済み枠 → 共有プール → メンバー / プロジェクト → 追跡可能な台帳。すべての段階を管理者が確認・取消できます。',startUsing:'利用を開始',creditUpdated:'枠の記録を更新しました',recommendedRoute:'推奨ルート',match:'適合度',remainingQuota:'残り枠',estimatedCost:'推定リクエスト費用',meetsQuality:'性能が品質要件を満たします',useExpiry:'期限が近い枠を優先',lowestCost:'最低コスト順',estimatedUse:'推定使用量',estimatedSave:'GPT-4o を直接使う場合より節約',routeReady:'プロバイダー接続後、このルールは各リクエスト前に自動実行されます。',settingOn:'ルールを有効にしました',settingOff:'ルールを無効にしました',routeGenerated:'節約ルートを生成しました'
});
Object.assign(i18n.ko, {
  complianceTitle:'규정 준수 사용',complianceCopy:'weavetoken는 사용자가 승인한 할당량만 기록하며 공급자의 속도, 시간 또는 계정 제한을 우회하지 않습니다. 연결 전에 API 또는 요금제가 공유를 허용하는지 확인하세요.',timeShiftCopy:'구성원의 활동 시간을 기준으로 현재 쉬고 있고 공유가 허용된 할당량에 요청을 전달합니다. 개인 사용은 항상 공유 릴레이보다 우선합니다.',ruleExpiry:'곧 만료되는 할당량 우선 사용',ruleCheap:'간단한 작업에는 최상위 모델을 사용하지 않음',ruleBudget:'예산 한도에서 자동 일시 중지',brandCaption:'공유 할당량 원장',currentWorkspace:'현재 작업 공간',workspaceName:'Acme 크리에이티브',workspaceNav:'작업 공간',managementNav:'관리',auditEnabled:'감사 모드 사용 중',userName:'린모',administrator:'관리자',activityAdded:'할당량을 공유 풀에 추가함',activityAllocated:'요청 할당량을 배정함',activitySynced:'구독 주기를 동기화함',designTeam:'디자인 팀',yesterday:'어제',system:'시스템',synced:'동기화됨',poolsCopy:'여러 모델의 할당량을 모아 구성원이나 프로젝트별로 배정합니다.',createFirstPool:'첫 공유 풀 만들기',ledgerCopy:'모든 할당량 이동에 시간, 모델, 구성원을 기록합니다.',ledgerPlaceholder:'개요로 돌아가 최근 활동 3개를 확인하세요',describeFirst:'먼저 작업을 설명하세요',routePlaceholder:'모델 성능, 가격, 남은 주기를 함께 평가합니다.',ruleExpiryCopy:'Gemini 할당량은 5일 뒤 초기화되며 저위험 일괄 작업에 적합합니다.',ruleCheapCopy:'일상 질문은 저비용 모델을 우선 사용하고 필요할 때만 업그레이드합니다.',ruleBudgetCopy:'구성원이나 프로젝트가 한도에 도달하면 관리자 승인이 필요합니다.',relaySummary:'도쿄 → 베를린 · 예상 처리 가능 18.4M token',tokyo:'도쿄',berlin:'베를린',newYork:'뉴욕',restingShared:'휴식 중 · 공유 가능',working:'작업 중',relaySoon:'곧 릴레이',personalUse:'개인 사용',shareWindow:'공유 가능 시간',membersCopy:'구성원을 초대하고 각 구성원의 모델 및 할당량 한도를 설정합니다.',inviteMember:'구성원 초대',providersCopy:'본인의 API Key로 공급자를 연결합니다. 키는 실행 환경에만 저장됩니다.',notConnected:'연결되지 않음',connect:'연결',settingsCopy:'구성원 한도, 만료 알림, 개인 우선 공유 규칙을 설정합니다.',personalFirst:'개인 할당량 우선',personalFirstCopy:'각 구성원은 공유 풀보다 개인 잔액을 먼저 사용합니다',allowSharing:'유휴 할당량 공유 허용',allowSharingCopy:'명시적으로 승인된 할당량만 공유되며 언제든 철회할 수 있습니다',lowBalanceAlert:'20% 미만 알림',lowBalanceAlertCopy:'작업 공간 관리자에게 알림',readonlyMembers:'신규 구성원은 읽기 전용',readonlyMembersCopy:'요청 전에 관리자 승인이 필요합니다',modalAddTitle:'할당량 추가',modalAddCopy:'승인할 양을 입력하세요. 출처와 사용 범위를 기록합니다.',quotaSource:'할당량 출처',shareableTokens:'공유 가능한 token 수',confirmShare:'이 할당량을 현재 작업 공간에서 공유하는 데 동의합니다',modalAddSubmit:'공유 풀에 추가',addedSuccess:'공유 풀에 추가됨',addedSuccessCopy:'할당량이 기록되었으며 구성원은 규칙에 따라 사용을 요청할 수 있습니다.',backOverview:'개요로 돌아가기',operationComplete:'작업 완료',modalCreateTitle:'공유 풀 만들기',modalCreateCopy:'먼저 명확한 범위를 정의한 다음 모델 할당량을 추가하세요.',modalCreateSubmit:'만들고 계속',modalInviteTitle:'구성원 초대',modalInviteCopy:'초대 링크를 받고 기본적으로 읽기 전용으로 참여합니다.',modalInviteSubmit:'초대 링크 생성',modalConnectTitle:'공급자 연결',modalConnectCopy:'본인의 API Key를 사용하며 키는 실행 환경을 벗어나지 않습니다.',modalConnectSubmit:'연결 저장',modalHowTitle:'할당량을 순환시키는 세 단계',modalHowCopy:'1. 승인된 할당량 연결  2. 구성원 경계 설정  3. 요청 라우팅 및 전체 원장 유지.',flowTitle:'할당량 흐름',flowCopy:'승인된 할당량 → 공유 풀 → 구성원 / 프로젝트 → 추적 가능한 원장. 관리자는 모든 단계를 검토하고 철회할 수 있습니다.',startUsing:'사용 시작',creditUpdated:'할당량 기록 업데이트됨',recommendedRoute:'추천 경로',match:'일치도',remainingQuota:'남은 할당량',estimatedCost:'예상 요청 비용',meetsQuality:'성능이 품질 요구를 충족함',useExpiry:'곧 초기화될 할당량 우선',lowestCost:'최저 비용순',estimatedUse:'예상 사용량',estimatedSave:'GPT-4o 직접 사용 대비 예상 절감',routeReady:'공급자 연결 후 이 규칙은 모든 요청 전에 자동 실행됩니다.',settingOn:'규칙이 켜졌습니다',settingOff:'규칙이 꺼졌습니다',routeGenerated:'절약 경로를 생성했습니다'
});
Object.assign(i18n.de, {
  complianceTitle:'Regelkonforme Nutzung',complianceCopy:'weavetoken erfasst nur autorisierte Kontingente und umgeht keine Geschwindigkeits-, Zeit- oder Kontobeschränkungen der Anbieter. Prüfen Sie vor der Verbindung, ob API oder Tarif das Teilen erlauben.',strategySimulator:'Strategie-Simulator',taskChat:'Alltagsfragen',taskCode:'Codegenerierung / Fehlersuche',taskLong:'Langtext-Zusammenfassung',taskBatch:'Stapelverarbeitung',qualitySave:'Ressourcen sparen',qualityBalanced:'Ausgewogen',qualityHigh:'Hohe Qualität',expiryFirst:'Bald zurückgesetzte Kontingente zuerst',expiryFirstCopy:'Ablaufverluste ohne Qualitätsverlust reduzieren',ruleExpiry:'Bald ablaufende Kontingente zuerst',ruleCheap:'Einfache Aufgaben ohne Spitzenmodell',ruleBudget:'Am Budgetlimit automatisch pausieren',timeShiftCopy:'Anfragen können autorisierte Kontingente derzeit inaktiver Mitglieder nutzen. Persönliche Nutzung hat immer Vorrang vor gemeinsamer Übergabe.',brandCaption:'Gemeinsames Kontingentbuch',currentWorkspace:'Aktueller Arbeitsbereich',workspaceName:'Acme Studio',workspaceNav:'Arbeitsbereich',managementNav:'Verwaltung',auditEnabled:'Prüfmodus aktiviert',userName:'Lin Mo',administrator:'Administrator',activityAdded:'Kontingent zum gemeinsamen Pool hinzugefügt',activityAllocated:'Anfragekontingent zugewiesen',activitySynced:'Abrechnungszeitraum synchronisiert',designTeam:'Designteam',yesterday:'Gestern',system:'System',synced:'Synchronisiert',poolsCopy:'Kontingente verschiedener Modelle bündeln und nach Mitglied oder Projekt verteilen.',createFirstPool:'Ersten gemeinsamen Pool erstellen',ledgerCopy:'Jede Kontingentbewegung protokolliert Zeit, Modell und Mitglied.',ledgerPlaceholder:'Zur Übersicht zurückkehren, um die letzten drei Aktivitäten zu sehen',describeFirst:'Aufgabe zuerst beschreiben',routePlaceholder:'Modellleistung, Preis und Restlaufzeit werden gemeinsam bewertet.',ruleExpiryCopy:'Das Gemini-Kontingent wird in 5 Tagen zurückgesetzt und eignet sich für risikoarme Stapelaufgaben.',ruleCheapCopy:'Alltagsfragen nutzen zuerst günstigere Modelle und wechseln nur bei Bedarf.',ruleBudgetCopy:'Erreicht ein Mitglied oder Projekt sein Limit, ist eine Administratorfreigabe erforderlich.',relaySummary:'Tokio → Berlin · geschätzte Kapazität 18,4M Token',tokyo:'Tokio',berlin:'Berlin',newYork:'New York',restingShared:'Ruhezeit · teilbar',working:'Aktiv',relaySoon:'Übergabe folgt',personalUse:'Persönliche Nutzung',shareWindow:'Teilbares Zeitfenster',membersCopy:'Mitglieder einladen und Modell- sowie Kontingentgrenzen je Person festlegen.',inviteMember:'Mitglied einladen',providersCopy:'Anbieter mit eigenem API Key verbinden. Der Schlüssel bleibt in Ihrer Laufzeitumgebung.',notConnected:'Nicht verbunden',connect:'Verbinden',settingsCopy:'Mitgliederlimits, Ablaufwarnungen und persönliche Priorität beim Teilen festlegen.',personalFirst:'Persönliches Kontingent zuerst',personalFirstCopy:'Jedes Mitglied nutzt zuerst sein eigenes Guthaben und dann den gemeinsamen Pool',allowSharing:'Teilen ungenutzter Kontingente erlauben',allowSharingCopy:'Nur ausdrücklich autorisierte Kontingente werden geteilt und können jederzeit zurückgezogen werden',lowBalanceAlert:'Warnung unter 20%',lowBalanceAlertCopy:'Administratoren des Arbeitsbereichs benachrichtigen',readonlyMembers:'Neue Mitglieder nur lesend',readonlyMembersCopy:'Vor Anfragen ist eine Administratorfreigabe erforderlich',modalAddTitle:'Kontingent hinzufügen',modalAddCopy:'Autorisierten Betrag eingeben. Quelle und Geltungsbereich werden erfasst.',quotaSource:'Kontingentquelle',shareableTokens:'Teilbare Token',confirmShare:'Ich bestätige, dass dieses Kontingent im aktuellen Arbeitsbereich geteilt werden darf',modalAddSubmit:'Zum gemeinsamen Pool hinzufügen',addedSuccess:'Zum gemeinsamen Pool hinzugefügt',addedSuccessCopy:'Das Kontingent ist erfasst und kann gemäß den Regeln angefordert werden.',backOverview:'Zur Übersicht',operationComplete:'Vorgang abgeschlossen',modalCreateTitle:'Gemeinsamen Pool erstellen',modalCreateCopy:'Zuerst einen klaren Rahmen festlegen, danach Modellkontingente hinzufügen.',modalCreateSubmit:'Erstellen und fortfahren',modalInviteTitle:'Mitglied einladen',modalInviteCopy:'Das Mitglied erhält einen Einladungslink und tritt standardmäßig nur lesend bei.',modalInviteSubmit:'Einladungslink erstellen',modalConnectTitle:'Anbieter verbinden',modalConnectCopy:'Eigenen API Key verwenden. Er verlässt die Laufzeitumgebung nicht.',modalConnectSubmit:'Verbindung speichern',modalHowTitle:'Drei Schritte für fließende Kontingente',modalHowCopy:'1. Autorisiertes Kontingent verbinden  2. Mitgliedergrenzen setzen  3. Anfragen routen und vollständiges Buch führen.',flowTitle:'So fließt das Kontingent',flowCopy:'Autorisiertes Kontingent → gemeinsamer Pool → Mitglied / Projekt → nachvollziehbares Buch. Administratoren können jeden Schritt prüfen und widerrufen.',startUsing:'Jetzt starten',creditUpdated:'Kontingenteintrag aktualisiert',recommendedRoute:'Empfohlene Route',match:'Übereinstimmung',remainingQuota:'Verbleibendes Kontingent',estimatedCost:'Geschätzte Anfragekosten',meetsQuality:'Leistung erfüllt die Qualitätsvorgabe',useExpiry:'Bald zurückgesetzte Kontingente bevorzugt',lowestCost:'Nach niedrigsten Kosten sortiert',estimatedUse:'Geschätzte Nutzung',estimatedSave:'Geschätzte Ersparnis gegenüber GPT-4o',routeReady:'Nach der Anbieteranbindung läuft diese Regel vor jeder Anfrage automatisch.',settingOn:'Regel aktiviert',settingOff:'Regel deaktiviert',routeGenerated:'Sparsame Route erstellt'
});
Object.assign(i18n.fr, {
  complianceTitle:'Utilisation conforme',complianceCopy:'weavetoken ne suit que les quotas autorisés et ne contourne aucune limite de débit, de temps ou de compte. Vérifiez avant connexion que votre API ou forfait autorise le partage.',strategySimulator:'Simulateur de stratégie',taskChat:'Questions courantes',taskCode:'Génération de code / débogage',taskLong:'Résumé de texte long',taskBatch:'Traitement par lot',qualitySave:'Économiser',qualityBalanced:'Équilibré',qualityHigh:'Haute qualité',expiryFirst:'Utiliser d’abord les quotas bientôt réinitialisés',expiryFirstCopy:'Réduire les pertes sans diminuer la qualité',ruleExpiry:'Utiliser d’abord les quotas proches de l’échéance',ruleCheap:'Réserver les modèles premium aux tâches complexes',ruleBudget:'Suspendre automatiquement à la limite',timeShiftCopy:'Les requêtes peuvent utiliser les quotas autorisés de membres actuellement inactifs. La priorité personnelle passe toujours avant le relais partagé.',brandCaption:'Registre de quotas partagés',currentWorkspace:'Espace actuel',workspaceName:'Studio Acme',workspaceNav:'Espace de travail',managementNav:'Gestion',auditEnabled:'Mode audit activé',userName:'Lin Mo',administrator:'Administrateur',activityAdded:'Quota ajouté au pool partagé',activityAllocated:'Quota de requête attribué',activitySynced:'Cycle d’abonnement synchronisé',designTeam:'Équipe design',yesterday:'Hier',system:'Système',synced:'Synchronisé',poolsCopy:'Regroupez les quotas de plusieurs modèles et répartissez-les par membre ou projet.',createFirstPool:'Créer le premier pool partagé',ledgerCopy:'Chaque mouvement de quota enregistre l’heure, le modèle et le membre.',ledgerPlaceholder:'Revenez à la vue d’ensemble pour voir les trois dernières activités',describeFirst:'Décrivez d’abord la tâche',routePlaceholder:'Le système évalue la capacité, le prix et la période restante.',ruleExpiryCopy:'Le quota Gemini sera réinitialisé dans 5 jours et convient aux traitements par lot à faible risque.',ruleCheapCopy:'Les questions courantes utilisent d’abord les modèles économiques et montent en gamme si nécessaire.',ruleBudgetCopy:'Lorsqu’un membre ou projet atteint sa limite, une approbation administrateur est requise.',relaySummary:'Tokyo → Berlin · capacité estimée 18,4M tokens',tokyo:'Tokyo',berlin:'Berlin',newYork:'New York',restingShared:'Repos · partageable',working:'Actif',relaySoon:'Relais bientôt',personalUse:'Usage personnel',shareWindow:'Fenêtre partageable',membersCopy:'Invitez des membres et définissez leurs limites de modèles et de quotas.',inviteMember:'Inviter un membre',providersCopy:'Connectez les fournisseurs avec votre propre API Key. La clé reste dans votre environnement d’exécution.',notConnected:'Non connecté',connect:'Connecter',settingsCopy:'Définissez les limites, alertes d’expiration et règles de partage avec priorité personnelle.',personalFirst:'Quota personnel prioritaire',personalFirstCopy:'Chaque membre utilise son propre solde avant le pool partagé',allowSharing:'Autoriser le partage des quotas inactifs',allowSharingCopy:'Seuls les quotas explicitement autorisés sont partagés et peuvent être retirés à tout moment',lowBalanceAlert:'Alerte sous 20 %',lowBalanceAlertCopy:'Notifier les administrateurs de l’espace',readonlyMembers:'Nouveaux membres en lecture seule',readonlyMembersCopy:'Une approbation administrateur est requise avant les requêtes',modalAddTitle:'Ajouter un quota',modalAddCopy:'Saisissez le montant autorisé. La source et la portée seront enregistrées.',quotaSource:'Source du quota',shareableTokens:'Tokens partageables',confirmShare:'Je confirme que ce quota peut être partagé dans l’espace actuel',modalAddSubmit:'Ajouter au pool partagé',addedSuccess:'Ajouté au pool partagé',addedSuccessCopy:'Le quota est enregistré et les membres peuvent le demander selon les règles.',backOverview:'Retour à la vue d’ensemble',operationComplete:'Opération terminée',modalCreateTitle:'Créer un pool partagé',modalCreateCopy:'Définissez d’abord un périmètre clair, puis ajoutez progressivement les quotas de modèles.',modalCreateSubmit:'Créer et continuer',modalInviteTitle:'Inviter un membre',modalInviteCopy:'Le membre reçoit un lien et rejoint par défaut en lecture seule.',modalInviteSubmit:'Générer le lien d’invitation',modalConnectTitle:'Connecter un fournisseur',modalConnectCopy:'Utilisez votre propre API Key. Elle ne quitte jamais votre environnement d’exécution.',modalConnectSubmit:'Enregistrer la connexion',modalHowTitle:'Trois étapes pour faire circuler les quotas',modalHowCopy:'1. Connecter les quotas autorisés  2. Définir les limites membres  3. Router les requêtes et conserver un registre complet.',flowTitle:'Circulation des quotas',flowCopy:'Quota autorisé → pool partagé → membre / projet → registre traçable. Les administrateurs peuvent examiner et révoquer chaque étape.',startUsing:'Commencer',creditUpdated:'Enregistrement du quota mis à jour',recommendedRoute:'Route recommandée',match:'Correspondance',remainingQuota:'Quota restant',estimatedCost:'Coût estimé de la requête',meetsQuality:'La capacité répond au niveau de qualité',useExpiry:'Priorité aux quotas bientôt réinitialisés',lowestCost:'Trié par coût minimal',estimatedUse:'Utilisation estimée',estimatedSave:'Économie estimée par rapport à GPT-4o',routeReady:'Après connexion du fournisseur, cette règle s’exécutera avant chaque requête.',settingOn:'Règle activée',settingOff:'Règle désactivée',routeGenerated:'Route économique générée'
});
Object.assign(i18n.es, {
  complianceTitle:'Uso conforme',complianceCopy:'weavetoken solo registra cuotas autorizadas y no elude límites de velocidad, tiempo o cuenta del proveedor. Confirma antes de conectar que tu API o plan permite compartir.',strategySimulator:'Simulador de estrategia',taskChat:'Preguntas cotidianas',taskCode:'Generación de código / depuración',taskLong:'Resumen de texto largo',taskBatch:'Procesamiento por lotes',qualitySave:'Ahorrar recursos',qualityBalanced:'Equilibrado',qualityHigh:'Alta calidad',expiryFirst:'Usar primero la cuota próxima a reiniciarse',expiryFirstCopy:'Reducir pérdidas sin bajar la calidad',ruleExpiry:'Usar primero la cuota próxima a vencer',ruleCheap:'Evitar modelos premium en tareas simples',ruleBudget:'Pausar al alcanzar el presupuesto',timeShiftCopy:'Las solicitudes pueden usar cuotas autorizadas de miembros inactivos en ese momento. La prioridad personal siempre precede al relevo compartido.',brandCaption:'Registro de cuotas compartidas',currentWorkspace:'Espacio actual',workspaceName:'Estudio Acme',workspaceNav:'Espacio de trabajo',managementNav:'Gestión',auditEnabled:'Modo de auditoría activo',userName:'Lin Mo',administrator:'Administrador',activityAdded:'Cuota añadida al fondo compartido',activityAllocated:'Cuota de solicitud asignada',activitySynced:'Ciclo de suscripción sincronizado',designTeam:'Equipo de diseño',yesterday:'Ayer',system:'Sistema',synced:'Sincronizado',poolsCopy:'Combina cuotas de distintos modelos y distribúyelas por miembro o proyecto.',createFirstPool:'Crear el primer fondo compartido',ledgerCopy:'Cada movimiento registra la hora, el modelo y el miembro.',ledgerPlaceholder:'Vuelve a Resumen para ver las tres actividades más recientes',describeFirst:'Describe primero la tarea',routePlaceholder:'El sistema evalúa capacidad, precio y periodo restante.',ruleExpiryCopy:'La cuota de Gemini se reinicia en 5 días y sirve para lotes de bajo riesgo.',ruleCheapCopy:'Las preguntas cotidianas usan primero modelos económicos y suben de nivel solo si hace falta.',ruleBudgetCopy:'Cuando un miembro o proyecto alcanza el límite, requiere aprobación administrativa.',relaySummary:'Tokio → Berlín · capacidad estimada de 18,4M tokens',tokyo:'Tokio',berlin:'Berlín',newYork:'Nueva York',restingShared:'En descanso · compartible',working:'Trabajando',relaySoon:'Próximo relevo',personalUse:'Uso personal',shareWindow:'Ventana compartible',membersCopy:'Invita miembros y fija límites de modelos y cuotas para cada uno.',inviteMember:'Invitar miembro',providersCopy:'Conecta proveedores con tu propia API Key. La clave permanece en tu entorno de ejecución.',notConnected:'Sin conectar',connect:'Conectar',settingsCopy:'Configura límites, avisos de vencimiento y prioridad personal al compartir.',personalFirst:'Primero la cuota personal',personalFirstCopy:'Cada miembro usa su saldo antes que el fondo compartido',allowSharing:'Permitir compartir cuota inactiva',allowSharingCopy:'Solo se comparte cuota autorizada explícitamente y puede retirarse en cualquier momento',lowBalanceAlert:'Avisar por debajo del 20 %',lowBalanceAlertCopy:'Notificar a los administradores del espacio',readonlyMembers:'Nuevos miembros en solo lectura',readonlyMembersCopy:'Se requiere aprobación administrativa antes de solicitar',modalAddTitle:'Añadir cuota',modalAddCopy:'Introduce el importe autorizado. Se registrarán el origen y el alcance.',quotaSource:'Origen de la cuota',shareableTokens:'Tokens compartibles',confirmShare:'Confirmo que esta cuota puede compartirse en el espacio actual',modalAddSubmit:'Añadir al fondo compartido',addedSuccess:'Añadido al fondo compartido',addedSuccessCopy:'La cuota está registrada y los miembros pueden solicitarla según las reglas.',backOverview:'Volver al resumen',operationComplete:'Operación completada',modalCreateTitle:'Crear fondo compartido',modalCreateCopy:'Define primero un límite claro y añade después las cuotas de modelos.',modalCreateSubmit:'Crear y continuar',modalInviteTitle:'Invitar a un miembro',modalInviteCopy:'Recibirá un enlace y se unirá en modo solo lectura de forma predeterminada.',modalInviteSubmit:'Generar enlace de invitación',modalConnectTitle:'Conectar proveedor',modalConnectCopy:'Usa tu propia API Key. Nunca sale de tu entorno de ejecución.',modalConnectSubmit:'Guardar conexión',modalHowTitle:'Tres pasos para mantener la cuota en movimiento',modalHowCopy:'1. Conectar cuota autorizada  2. Definir límites de miembros  3. Enrutar solicitudes y conservar el registro.',flowTitle:'Cómo fluye la cuota',flowCopy:'Cuota autorizada → fondo compartido → miembro / proyecto → registro trazable. Los administradores pueden revisar y revocar cada paso.',startUsing:'Empezar a usar',creditUpdated:'Registro de cuota actualizado',recommendedRoute:'Ruta recomendada',match:'Coincidencia',remainingQuota:'Cuota restante',estimatedCost:'Coste estimado de la solicitud',meetsQuality:'La capacidad cumple el nivel de calidad',useExpiry:'Prioridad a la cuota próxima a reiniciarse',lowestCost:'Ordenado por menor coste',estimatedUse:'Uso estimado',estimatedSave:'Ahorro estimado frente a GPT-4o',routeReady:'Tras conectar el proveedor, esta regla se ejecutará antes de cada solicitud.',settingOn:'Regla activada',settingOff:'Regla desactivada',routeGenerated:'Ruta eficiente generada'
});
Object.assign(i18n.pt, {
  complianceTitle:'Uso em conformidade',complianceCopy:'O weavetoken registra apenas cotas autorizadas e não contorna limites de velocidade, tempo ou conta do provedor. Confirme antes de conectar se sua API ou plano permite compartilhamento.',strategySimulator:'Simulador de estratégia',taskChat:'Perguntas cotidianas',taskCode:'Geração de código / depuração',taskLong:'Resumo de texto longo',taskBatch:'Processamento em lote',qualitySave:'Economizar recursos',qualityBalanced:'Equilibrado',qualityHigh:'Alta qualidade',expiryFirst:'Usar primeiro a cota próxima da redefinição',expiryFirstCopy:'Reduzir perdas sem baixar a qualidade',ruleExpiry:'Usar primeiro a cota próxima do vencimento',ruleCheap:'Evitar modelos premium em tarefas simples',ruleBudget:'Pausar ao atingir o orçamento',timeShiftCopy:'As solicitações podem usar cotas autorizadas de membros inativos naquele momento. A prioridade pessoal sempre vem antes do revezamento compartilhado.',brandCaption:'Registro de cotas compartilhadas',currentWorkspace:'Espaço atual',workspaceName:'Estúdio Acme',workspaceNav:'Espaço de trabalho',managementNav:'Gestão',auditEnabled:'Modo de auditoria ativo',userName:'Lin Mo',administrator:'Administrador',activityAdded:'Cota adicionada ao pool compartilhado',activityAllocated:'Cota da solicitação alocada',activitySynced:'Ciclo de assinatura sincronizado',designTeam:'Equipe de design',yesterday:'Ontem',system:'Sistema',synced:'Sincronizado',poolsCopy:'Combine cotas de vários modelos e distribua por membro ou projeto.',createFirstPool:'Criar o primeiro pool compartilhado',ledgerCopy:'Cada movimentação registra hora, modelo e membro.',ledgerPlaceholder:'Volte à Visão geral para ver as três atividades mais recentes',describeFirst:'Descreva primeiro a tarefa',routePlaceholder:'O sistema avalia capacidade, preço e período restante.',ruleExpiryCopy:'A cota do Gemini será redefinida em 5 dias e serve para lotes de baixo risco.',ruleCheapCopy:'Perguntas cotidianas usam primeiro modelos econômicos e sobem de nível só quando necessário.',ruleBudgetCopy:'Quando um membro ou projeto atinge o limite, é necessária aprovação do administrador.',relaySummary:'Tóquio → Berlim · capacidade estimada de 18,4M tokens',tokyo:'Tóquio',berlin:'Berlim',newYork:'Nova York',restingShared:'Em descanso · compartilhável',working:'Trabalhando',relaySoon:'Próximo revezamento',personalUse:'Uso pessoal',shareWindow:'Janela compartilhável',membersCopy:'Convide membros e defina limites de modelos e cotas para cada pessoa.',inviteMember:'Convidar membro',providersCopy:'Conecte provedores com sua própria API Key. A chave permanece no ambiente de execução.',notConnected:'Não conectado',connect:'Conectar',settingsCopy:'Defina limites, alertas de vencimento e prioridade pessoal no compartilhamento.',personalFirst:'Cota pessoal primeiro',personalFirstCopy:'Cada membro usa o próprio saldo antes do pool compartilhado',allowSharing:'Permitir compartilhar cota ociosa',allowSharingCopy:'Somente cotas explicitamente autorizadas são compartilhadas e podem ser retiradas a qualquer momento',lowBalanceAlert:'Alertar abaixo de 20%',lowBalanceAlertCopy:'Notificar administradores do espaço',readonlyMembers:'Novos membros somente leitura',readonlyMembersCopy:'É necessária aprovação do administrador antes das solicitações',modalAddTitle:'Adicionar cota',modalAddCopy:'Informe o valor autorizado. A origem e o escopo serão registrados.',quotaSource:'Origem da cota',shareableTokens:'Tokens compartilháveis',confirmShare:'Confirmo que esta cota pode ser compartilhada no espaço atual',modalAddSubmit:'Adicionar ao pool compartilhado',addedSuccess:'Adicionado ao pool compartilhado',addedSuccessCopy:'A cota foi registrada e os membros podem solicitá-la conforme as regras.',backOverview:'Voltar à visão geral',operationComplete:'Operação concluída',modalCreateTitle:'Criar pool compartilhado',modalCreateCopy:'Defina primeiro um limite claro e depois adicione cotas de modelos.',modalCreateSubmit:'Criar e continuar',modalInviteTitle:'Convidar um membro',modalInviteCopy:'O membro recebe um link e entra como somente leitura por padrão.',modalInviteSubmit:'Gerar link de convite',modalConnectTitle:'Conectar provedor',modalConnectCopy:'Use sua própria API Key. Ela nunca sai do ambiente de execução.',modalConnectSubmit:'Salvar conexão',modalHowTitle:'Três etapas para manter a cota em movimento',modalHowCopy:'1. Conectar cota autorizada  2. Definir limites de membros  3. Rotear solicitações e manter o registro.',flowTitle:'Como a cota circula',flowCopy:'Cota autorizada → pool compartilhado → membro / projeto → registro rastreável. Administradores podem revisar e revogar cada etapa.',startUsing:'Começar a usar',creditUpdated:'Registro de cota atualizado',recommendedRoute:'Rota recomendada',match:'Compatibilidade',remainingQuota:'Cota restante',estimatedCost:'Custo estimado da solicitação',meetsQuality:'A capacidade atende ao nível de qualidade',useExpiry:'Prioridade para cota próxima da redefinição',lowestCost:'Ordenado pelo menor custo',estimatedUse:'Uso estimado',estimatedSave:'Economia estimada em relação ao GPT-4o',routeReady:'Após conectar o provedor, esta regra será executada antes de cada solicitação.',settingOn:'Regra ativada',settingOff:'Regra desativada',routeGenerated:'Rota econômica gerada'
});
Object.assign(i18n.it, {
  complianceTitle:'Uso conforme',complianceCopy:'weavetoken registra solo quote autorizzate e non aggira limiti di velocità, tempo o account del provider. Prima del collegamento verifica che API o piano consentano la condivisione.',strategySimulator:'Simulatore di strategia',taskChat:'Domande quotidiane',taskCode:'Generazione codice / debug',taskLong:'Riassunto di testi lunghi',taskBatch:'Elaborazione in batch',qualitySave:'Risparmio risorse',qualityBalanced:'Bilanciata',qualityHigh:'Alta qualità',expiryFirst:'Usa prima le quote prossime al ripristino',expiryFirstCopy:'Riduci gli sprechi senza abbassare la qualità',ruleExpiry:'Usa prima le quote in scadenza',ruleCheap:'Evita modelli premium per attività semplici',ruleBudget:'Sospendi al limite di budget',timeShiftCopy:'Le richieste possono usare quote autorizzate di membri inattivi in quel momento. La priorità personale viene sempre prima del passaggio condiviso.',brandCaption:'Registro quote condivise',currentWorkspace:'Spazio corrente',workspaceName:'Studio Acme',workspaceNav:'Spazio di lavoro',managementNav:'Gestione',auditEnabled:'Modalità audit attiva',userName:'Lin Mo',administrator:'Amministratore',activityAdded:'Quota aggiunta al pool condiviso',activityAllocated:'Quota della richiesta assegnata',activitySynced:'Ciclo di abbonamento sincronizzato',designTeam:'Team di design',yesterday:'Ieri',system:'Sistema',synced:'Sincronizzato',poolsCopy:'Riunisci quote di modelli diversi e distribuiscile per membro o progetto.',createFirstPool:'Crea il primo pool condiviso',ledgerCopy:'Ogni movimento registra ora, modello e membro.',ledgerPlaceholder:'Torna alla Panoramica per vedere le ultime tre attività',describeFirst:'Descrivi prima il compito',routePlaceholder:'Il sistema valuta capacità, prezzo e periodo residuo.',ruleExpiryCopy:'La quota Gemini verrà ripristinata tra 5 giorni ed è adatta a batch a basso rischio.',ruleCheapCopy:'Le domande quotidiane usano prima modelli economici e passano a quelli superiori solo se necessario.',ruleBudgetCopy:'Quando un membro o progetto raggiunge il limite, serve l’approvazione dell’amministratore.',relaySummary:'Tokyo → Berlino · capacità stimata 18,4M token',tokyo:'Tokyo',berlin:'Berlino',newYork:'New York',restingShared:'A riposo · condivisibile',working:'Al lavoro',relaySoon:'Prossimo passaggio',personalUse:'Uso personale',shareWindow:'Finestra condivisibile',membersCopy:'Invita membri e imposta limiti di modelli e quote per ciascuno.',inviteMember:'Invita membro',providersCopy:'Collega i provider con la tua API Key. La chiave resta nell’ambiente di esecuzione.',notConnected:'Non connesso',connect:'Connetti',settingsCopy:'Imposta limiti, avvisi di scadenza e priorità personale nella condivisione.',personalFirst:'Prima la quota personale',personalFirstCopy:'Ogni membro usa il proprio saldo prima del pool condiviso',allowSharing:'Consenti la condivisione della quota inattiva',allowSharingCopy:'Vengono condivise solo quote autorizzate esplicitamente, revocabili in qualsiasi momento',lowBalanceAlert:'Avviso sotto il 20%',lowBalanceAlertCopy:'Notifica gli amministratori dello spazio',readonlyMembers:'Nuovi membri in sola lettura',readonlyMembersCopy:'Serve l’approvazione dell’amministratore prima delle richieste',modalAddTitle:'Aggiungi quota',modalAddCopy:'Inserisci l’importo autorizzato. Origine e ambito verranno registrati.',quotaSource:'Origine quota',shareableTokens:'Token condivisibili',confirmShare:'Confermo che questa quota può essere condivisa nello spazio corrente',modalAddSubmit:'Aggiungi al pool condiviso',addedSuccess:'Aggiunto al pool condiviso',addedSuccessCopy:'La quota è registrata e i membri possono richiederla secondo le regole.',backOverview:'Torna alla panoramica',operationComplete:'Operazione completata',modalCreateTitle:'Crea pool condiviso',modalCreateCopy:'Definisci prima un confine chiaro, poi aggiungi le quote dei modelli.',modalCreateSubmit:'Crea e continua',modalInviteTitle:'Invita un membro',modalInviteCopy:'Il membro riceve un link e accede in sola lettura per impostazione predefinita.',modalInviteSubmit:'Genera link di invito',modalConnectTitle:'Collega provider',modalConnectCopy:'Usa la tua API Key. Non lascia mai l’ambiente di esecuzione.',modalConnectSubmit:'Salva connessione',modalHowTitle:'Tre passaggi per far circolare le quote',modalHowCopy:'1. Collega quote autorizzate  2. Imposta i limiti dei membri  3. Instrada le richieste e conserva il registro.',flowTitle:'Come circola la quota',flowCopy:'Quota autorizzata → pool condiviso → membro / progetto → registro tracciabile. Gli amministratori possono verificare e revocare ogni passaggio.',startUsing:'Inizia a usare',creditUpdated:'Registro quota aggiornato',recommendedRoute:'Percorso consigliato',match:'Compatibilità',remainingQuota:'Quota rimanente',estimatedCost:'Costo stimato della richiesta',meetsQuality:'La capacità soddisfa il livello di qualità',useExpiry:'Priorità alle quote prossime al ripristino',lowestCost:'Ordinato per costo minimo',estimatedUse:'Uso stimato',estimatedSave:'Risparmio stimato rispetto a GPT-4o',routeReady:'Dopo il collegamento del provider, questa regola verrà eseguita prima di ogni richiesta.',settingOn:'Regola attivata',settingOff:'Regola disattivata',routeGenerated:'Percorso efficiente generato'
});
Object.assign(i18n['zh-CN'], {demoSnapshot:'演示快照',modelMixLabel:'模型组合',activityLogLabel:'活动日志',guardrailsLabel:'防护规则',sharedPoolsLabel:'共享池',usageLedgerLabel:'使用账本',smartRoutingLabel:'智能路由',requestProfileLabel:'请求配置',readyLabel:'准备就绪',resourceRulesLabel:'资源规则',timeShiftLabel:'时间差调度',membersLabel:'成员',providersLabel:'供应商',policiesLabel:'策略'});
Object.assign(i18n.en, {demoSnapshot:'Demo snapshot',modelMixLabel:'Model mix',activityLogLabel:'Activity log',guardrailsLabel:'Guardrails',sharedPoolsLabel:'Shared pools',usageLedgerLabel:'Usage ledger',smartRoutingLabel:'Smart routing',requestProfileLabel:'Request profile',readyLabel:'Ready when you are',resourceRulesLabel:'Resource rules',timeShiftLabel:'Time-shift scheduling',membersLabel:'Members',providersLabel:'Providers',policiesLabel:'Policies'});
Object.assign(i18n['zh-TW'], {demoSnapshot:'示範快照',modelMixLabel:'模型組合',activityLogLabel:'活動日誌',guardrailsLabel:'防護規則',sharedPoolsLabel:'共享池',usageLedgerLabel:'使用帳本',smartRoutingLabel:'智慧路由',requestProfileLabel:'請求設定',readyLabel:'準備就緒',resourceRulesLabel:'資源規則',timeShiftLabel:'時間差調度',membersLabel:'成員',providersLabel:'供應商',policiesLabel:'策略'});
Object.assign(i18n.ja, {demoSnapshot:'デモスナップショット',modelMixLabel:'モデル構成',activityLogLabel:'アクティビティログ',guardrailsLabel:'安全ルール',sharedPoolsLabel:'共有プール',usageLedgerLabel:'利用台帳',smartRoutingLabel:'スマートルーティング',requestProfileLabel:'リクエスト設定',readyLabel:'準備完了',resourceRulesLabel:'リソースルール',timeShiftLabel:'時差スケジューリング',membersLabel:'メンバー',providersLabel:'プロバイダー',policiesLabel:'ポリシー'});
Object.assign(i18n.ko, {demoSnapshot:'데모 스냅샷',modelMixLabel:'모델 구성',activityLogLabel:'활동 로그',guardrailsLabel:'보호 규칙',sharedPoolsLabel:'공유 풀',usageLedgerLabel:'사용 원장',smartRoutingLabel:'스마트 라우팅',requestProfileLabel:'요청 설정',readyLabel:'준비 완료',resourceRulesLabel:'자원 규칙',timeShiftLabel:'시간대 교대 예약',membersLabel:'구성원',providersLabel:'공급자',policiesLabel:'정책'});
Object.assign(i18n.de, {demoSnapshot:'Demo-Stand',modelMixLabel:'Modellmix',activityLogLabel:'Aktivitätsprotokoll',guardrailsLabel:'Schutzregeln',sharedPoolsLabel:'Gemeinsame Pools',usageLedgerLabel:'Nutzungsbuch',smartRoutingLabel:'Intelligentes Routing',requestProfileLabel:'Anfrageprofil',readyLabel:'Bereit',resourceRulesLabel:'Ressourcenregeln',timeShiftLabel:'Zeitzonenplanung',membersLabel:'Mitglieder',providersLabel:'Anbieter',policiesLabel:'Richtlinien'});
Object.assign(i18n.fr, {demoSnapshot:'Aperçu démo',modelMixLabel:'Répartition des modèles',activityLogLabel:'Journal d’activité',guardrailsLabel:'Règles de protection',sharedPoolsLabel:'Pools partagés',usageLedgerLabel:'Registre d’usage',smartRoutingLabel:'Routage intelligent',requestProfileLabel:'Profil de requête',readyLabel:'Prêt',resourceRulesLabel:'Règles de ressources',timeShiftLabel:'Planification par fuseaux',membersLabel:'Membres',providersLabel:'Fournisseurs',policiesLabel:'Politiques'});
Object.assign(i18n.es, {demoSnapshot:'Instantánea de demostración',modelMixLabel:'Combinación de modelos',activityLogLabel:'Registro de actividad',guardrailsLabel:'Reglas de protección',sharedPoolsLabel:'Fondos compartidos',usageLedgerLabel:'Registro de uso',smartRoutingLabel:'Enrutamiento inteligente',requestProfileLabel:'Perfil de solicitud',readyLabel:'Preparado',resourceRulesLabel:'Reglas de recursos',timeShiftLabel:'Programación por husos',membersLabel:'Miembros',providersLabel:'Proveedores',policiesLabel:'Políticas'});
Object.assign(i18n.pt, {demoSnapshot:'Visão da demonstração',modelMixLabel:'Combinação de modelos',activityLogLabel:'Registro de atividade',guardrailsLabel:'Regras de proteção',sharedPoolsLabel:'Pools compartilhados',usageLedgerLabel:'Registro de uso',smartRoutingLabel:'Roteamento inteligente',requestProfileLabel:'Perfil da solicitação',readyLabel:'Pronto',resourceRulesLabel:'Regras de recursos',timeShiftLabel:'Agendamento por fusos',membersLabel:'Membros',providersLabel:'Provedores',policiesLabel:'Políticas'});
Object.assign(i18n.it, {demoSnapshot:'Istantanea demo',modelMixLabel:'Combinazione modelli',activityLogLabel:'Registro attività',guardrailsLabel:'Regole di protezione',sharedPoolsLabel:'Pool condivisi',usageLedgerLabel:'Registro utilizzo',smartRoutingLabel:'Instradamento intelligente',requestProfileLabel:'Profilo richiesta',readyLabel:'Pronto',resourceRulesLabel:'Regole risorse',timeShiftLabel:'Pianificazione per fusi',membersLabel:'Membri',providersLabel:'Provider',policiesLabel:'Politiche'});

Object.assign(i18n['zh-CN'], {navProviders:'贡献 API 节点',contributeIdle:'贡献闲置额度',contributionNode:'贡献节点',contributeTitle:'把真实用掉的闲置 API，换成以后可用的积分。',contributeCopy:'你的本地节点只在设定的闲置时段接单。每次请求完成后，系统核验真实 token 用量，再记入长期有效的站内积分。',settleAfterUse:'使用后结算',noAdvanceMint:'不预支、不伪造未来额度',nodeSetup:'节点设置',configureContribution:'配置贡献窗口',apiProvider:'API 供应商',model:'模型',idleWindow:'闲置共享时段',windowNight:'00:00–08:00 · 本地时间',windowWork:'09:00–18:00 · 本地时间',windowWeekend:'仅周末',dailyCap:'每日贡献上限',personalPriority:'个人请求绝对优先',personalPriorityCopy:'检测到你开始使用时，共享会立即暂停',generateConnector:'生成本地连接器',keyStaysLocal:'页面不输入 API Key。密钥只放在你本机的环境变量中。',waitingSetup:'等待配置',nodeReady:'节点已就绪',localAgent:'本地贡献代理',runLocally:'在你的电脑上运行',verifiedTokens:'已验证贡献',earnedCredits:'已获得积分',settlementFormula:'结算公式',formulaCopy:'ACU = 已验证 token × 模型权重',simulateUsage:'模拟一笔真实用量',demoOnly:'以上是产品演示数据，不会发起真实 API 请求。',verifiedSettlement:'可验证结算',howBankingWorks:'用量怎样变成可存的积分',appendOnlyLedger:'只追加账本',flowLocalKey:'密钥留在本机',flowLocalKeyCopy:'贡献代理读取本地环境变量。',flowIdleRoute:'闲时承接请求',flowIdleRouteCopy:'仅在授权窗口和上限内路由。',flowReceipt:'验证用量回执',flowReceiptCopy:'记录模型、输入、输出和时间。',flowMint:'记入 ACU 积分',flowMintCopy:'以后的请求可按路由规则消费。',receiptId:'回执',actualUsage:'实际用量',creditChange:'积分变动',status:'状态',noReceipts:'启动节点后，已验证的用量回执会出现在这里。',verified:'已验证',connectorReady:'本地连接器已生成',usageVerified:'用量已验证并记账',commandCopied:'命令已复制'});
Object.assign(i18n['zh-TW'], {navProviders:'貢獻 API 節點',contributeIdle:'貢獻閒置額度',contributionNode:'貢獻節點',contributeTitle:'把真實用掉的閒置 API，換成以後可用的點數。',contributeCopy:'本地節點只在設定的閒置時段接單。每次請求完成後，系統驗證真實 token 用量，再記入長期有效的站內點數。',settleAfterUse:'使用後結算',noAdvanceMint:'不預支、不偽造未來額度',nodeSetup:'節點設定',configureContribution:'設定貢獻視窗',apiProvider:'API 供應商',model:'模型',idleWindow:'閒置共享時段',windowNight:'00:00–08:00 · 當地時間',windowWork:'09:00–18:00 · 當地時間',windowWeekend:'僅週末',dailyCap:'每日貢獻上限',personalPriority:'個人請求絕對優先',personalPriorityCopy:'偵測到你開始使用時，共享會立即暫停',generateConnector:'產生本地連接器',keyStaysLocal:'頁面不輸入 API Key。密鑰只放在本機環境變數中。',waitingSetup:'等待設定',nodeReady:'節點已就緒',localAgent:'本地貢獻代理',runLocally:'在你的電腦上執行',verifiedTokens:'已驗證貢獻',earnedCredits:'已獲得點數',settlementFormula:'結算公式',formulaCopy:'ACU = 已驗證 token × 模型權重',simulateUsage:'模擬一筆真實用量',demoOnly:'以上是產品示範資料，不會發起真實 API 請求。',verifiedSettlement:'可驗證結算',howBankingWorks:'用量如何變成可儲存點數',appendOnlyLedger:'僅附加帳本',flowLocalKey:'密鑰留在本機',flowLocalKeyCopy:'貢獻代理讀取本地環境變數。',flowIdleRoute:'閒時承接請求',flowIdleRouteCopy:'僅在授權視窗與上限內路由。',flowReceipt:'驗證用量回執',flowReceiptCopy:'記錄模型、輸入、輸出與時間。',flowMint:'記入 ACU 點數',flowMintCopy:'以後的請求可依路由規則消費。',receiptId:'回執',actualUsage:'實際用量',creditChange:'點數變動',status:'狀態',noReceipts:'啟動節點後，已驗證的用量回執會顯示在這裡。',verified:'已驗證',connectorReady:'本地連接器已產生',usageVerified:'用量已驗證並記帳',commandCopied:'命令已複製'});
Object.assign(i18n.en, {navProviders:'Contribute API node',contributeIdle:'Contribute idle quota',contributionNode:'Contribution node',contributeTitle:'Turn API usage served while idle into credits you can use later.',contributeCopy:'Your local node accepts work only during chosen idle hours. After each request, verified token usage is recorded as durable internal credits.',settleAfterUse:'Settle after use',noAdvanceMint:'No advances or invented future quota',nodeSetup:'Node setup',configureContribution:'Configure contribution window',apiProvider:'API provider',model:'Model',idleWindow:'Idle sharing window',windowNight:'00:00–08:00 · local time',windowWork:'09:00–18:00 · local time',windowWeekend:'Weekends only',dailyCap:'Daily contribution cap',personalPriority:'Personal requests always first',personalPriorityCopy:'Sharing pauses as soon as your own activity is detected',generateConnector:'Generate local connector',keyStaysLocal:'No API key is entered here. Keep it only in a local environment variable.',waitingSetup:'Waiting for setup',nodeReady:'Node ready',localAgent:'Local contribution agent',runLocally:'Run on your computer',verifiedTokens:'Verified contribution',earnedCredits:'Credits earned',settlementFormula:'Settlement formula',formulaCopy:'ACU = verified tokens × model weight',simulateUsage:'Simulate verified usage',demoOnly:'Product demo data only. No real API request is made.',verifiedSettlement:'Verifiable settlement',howBankingWorks:'How usage becomes bankable credits',appendOnlyLedger:'Append-only ledger',flowLocalKey:'Key stays local',flowLocalKeyCopy:'The agent reads a local environment variable.',flowIdleRoute:'Serve while idle',flowIdleRouteCopy:'Route only within the approved window and cap.',flowReceipt:'Verify usage receipt',flowReceiptCopy:'Record model, input, output, and time.',flowMint:'Credit ACU',flowMintCopy:'Spend it later through routing rules.',receiptId:'Receipt',actualUsage:'Actual usage',creditChange:'Credit change',status:'Status',noReceipts:'Verified usage receipts will appear here after the node starts.',verified:'Verified',connectorReady:'Local connector generated',usageVerified:'Usage verified and credited',commandCopied:'Command copied'});
Object.assign(i18n.ja, {navProviders:'API ノードを提供',contributeIdle:'余剩枠を提供',contributionNode:'提供ノード',contributeTitle:'アイドル時の API 実使用を後で使えるクレジットへ。',contributeCopy:'ローカルノードは設定時間のみ処理し、検証済み token 利用量を長期有効な内部クレジットに記録します。',settleAfterUse:'利用後に精算',noAdvanceMint:'未来枠の前払い・偽造なし',nodeSetup:'ノード設定',configureContribution:'提供時間を設定',apiProvider:'API プロバイダー',model:'モデル',idleWindow:'共有時間',windowNight:'00:00–08:00 · 現地時間',windowWork:'09:00–18:00 · 現地時間',windowWeekend:'週末のみ',dailyCap:'1日の上限',personalPriority:'個人リクエストを最優先',personalPriorityCopy:'本人の利用を検知すると共有を即停止',generateConnector:'ローカル接続を生成',keyStaysLocal:'API Key はここに入力せず、ローカル環境変数のみに保存します。',waitingSetup:'設定待ち',nodeReady:'ノード準備完了',localAgent:'ローカル提供エージェント',runLocally:'自分の PC で実行',verifiedTokens:'検証済み提供',earnedCredits:'獲得クレジット',settlementFormula:'精算式',formulaCopy:'ACU = 検証 token × モデル係数',simulateUsage:'実利用をシミュレート',demoOnly:'デモデータのみで、実際の API は呼び出しません。',verifiedSettlement:'検証可能な精算',howBankingWorks:'利用量を保存可能なクレジットへ',appendOnlyLedger:'追記式台帳',flowLocalKey:'キーはローカル',flowLocalKeyCopy:'エージェントが環境変数を読み込みます。',flowIdleRoute:'空き時間に処理',flowIdleRouteCopy:'許可時間と上限内のみルーティング。',flowReceipt:'利用明細を検証',flowReceiptCopy:'モデル、入出力、時刻を記録。',flowMint:'ACU を記帳',flowMintCopy:'後でルーティングに使えます。',receiptId:'明細',actualUsage:'実利用量',creditChange:'クレジット変動',status:'状態',noReceipts:'ノード起動後に検証済み明細が表示されます。',verified:'検証済み',connectorReady:'ローカル接続を生成しました',usageVerified:'利用量を検証・記帳しました',commandCopied:'コマンドをコピーしました'});
Object.assign(i18n.ko, {navProviders:'API 노드 기여',contributeIdle:'유휴 할당량 기여',contributionNode:'기여 노드',contributeTitle:'유휴 시간에 실제 사용된 API를 나중에 쓸 수 있는 크레딧으로.',contributeCopy:'로컬 노드는 설정한 유휴 시간에만 작업하며, 검증된 token 사용량을 장기 보존 내부 크레딧으로 기록합니다.',settleAfterUse:'사용 후 정산',noAdvanceMint:'미래 할당량 선지급·위조 없음',nodeSetup:'노드 설정',configureContribution:'기여 시간 설정',apiProvider:'API 공급자',model:'모델',idleWindow:'유휴 공유 시간',windowNight:'00:00–08:00 · 현지 시간',windowWork:'09:00–18:00 · 현지 시간',windowWeekend:'주말만',dailyCap:'일일 기여 한도',personalPriority:'개인 요청 절대 우선',personalPriorityCopy:'본인 사용이 감지되면 공유를 즉시 중지',generateConnector:'로컬 커넥터 생성',keyStaysLocal:'API Key를 이 화면에 입력하지 않고 로컬 환경 변수에만 보관합니다.',waitingSetup:'설정 대기',nodeReady:'노드 준비 완료',localAgent:'로컬 기여 에이전트',runLocally:'내 컴퓨터에서 실행',verifiedTokens:'검증된 기여',earnedCredits:'획득 크레딧',settlementFormula:'정산식',formulaCopy:'ACU = 검증 token × 모델 가중치',simulateUsage:'실제 사용량 시뮬레이션',demoOnly:'데모 데이터이며 실제 API 요청은 없습니다.',verifiedSettlement:'검증 가능 정산',howBankingWorks:'사용량이 저장 가능한 크레딧이 되는 방식',appendOnlyLedger:'추가 전용 원장',flowLocalKey:'키는 로컬에 보관',flowLocalKeyCopy:'에이전트가 로컬 환경 변수를 읽습니다.',flowIdleRoute:'유휴 시 요청 처리',flowIdleRouteCopy:'승인된 시간과 한도 안에서만 라우팅.',flowReceipt:'사용 영수증 검증',flowReceiptCopy:'모델, 입출력, 시간을 기록.',flowMint:'ACU 기록',flowMintCopy:'나중에 라우팅 규칙으로 사용.',receiptId:'영수증',actualUsage:'실제 사용량',creditChange:'크레딧 변동',status:'상태',noReceipts:'노드 시작 후 검증된 사용 영수증이 표시됩니다.',verified:'검증됨',connectorReady:'로컬 커넥터가 생성됨',usageVerified:'사용량 검증 및 기록 완료',commandCopied:'명령어 복사됨'});
Object.assign(i18n.de, {navProviders:'API-Knoten beitragen',contributeIdle:'Ungenutztes Kontingent beitragen',contributionNode:'Beitragsknoten',contributeTitle:'API-Nutzung in Leerlaufzeiten in später nutzbare Guthaben umwandeln.',contributeCopy:'Der lokale Knoten arbeitet nur im gewählten Zeitfenster. Verifizierte Token-Nutzung wird danach als dauerhaftes internes Guthaben verbucht.',settleAfterUse:'Nach Nutzung abrechnen',noAdvanceMint:'Keine Vorschüsse oder erfundenen Kontingente',nodeSetup:'Knoten einrichten',configureContribution:'Beitragsfenster festlegen',apiProvider:'API-Anbieter',model:'Modell',idleWindow:'Freigabefenster',windowNight:'00:00–08:00 · Ortszeit',windowWork:'09:00–18:00 · Ortszeit',windowWeekend:'Nur Wochenende',dailyCap:'Tägliches Beitragslimit',personalPriority:'Eigene Anfragen immer zuerst',personalPriorityCopy:'Die Freigabe pausiert bei eigener Aktivität sofort',generateConnector:'Lokalen Connector erzeugen',keyStaysLocal:'Kein API Key wird hier eingegeben. Er bleibt in einer lokalen Umgebungsvariable.',waitingSetup:'Wartet auf Einrichtung',nodeReady:'Knoten bereit',localAgent:'Lokaler Beitragsagent',runLocally:'Auf deinem Computer ausführen',verifiedTokens:'Verifizierter Beitrag',earnedCredits:'Verdientes Guthaben',settlementFormula:'Abrechnungsformel',formulaCopy:'ACU = verifizierte Token × Modellgewicht',simulateUsage:'Verifizierte Nutzung simulieren',demoOnly:'Nur Demodaten. Es erfolgt kein echter API-Aufruf.',verifiedSettlement:'Prüfbare Abrechnung',howBankingWorks:'So wird Nutzung zu speicherbarem Guthaben',appendOnlyLedger:'Nur-anhängen-Buch',flowLocalKey:'Schlüssel bleibt lokal',flowLocalKeyCopy:'Der Agent liest eine lokale Umgebungsvariable.',flowIdleRoute:'Im Leerlauf bedienen',flowIdleRouteCopy:'Nur im erlaubten Fenster und Limit routen.',flowReceipt:'Nutzungsbeleg prüfen',flowReceiptCopy:'Modell, Ein-/Ausgabe und Zeit erfassen.',flowMint:'ACU gutschreiben',flowMintCopy:'Später über Routingregeln verwenden.',receiptId:'Beleg',actualUsage:'Tatsächliche Nutzung',creditChange:'Guthabenänderung',status:'Status',noReceipts:'Verifizierte Nutzungsbelege erscheinen nach Knotenstart hier.',verified:'Verifiziert',connectorReady:'Lokaler Connector erzeugt',usageVerified:'Nutzung verifiziert und verbucht',commandCopied:'Befehl kopiert'});
Object.assign(i18n.fr, {navProviders:'Contribuer un nœud API',contributeIdle:'Contribuer le quota inutilisé',contributionNode:'Nœud contributeur',contributeTitle:'Transformer l’usage API servi au repos en crédits utilisables plus tard.',contributeCopy:'Le nœud local ne travaille que pendant les plages choisies. L’usage token vérifié est ensuite inscrit en crédits internes durables.',settleAfterUse:'Régler après usage',noAdvanceMint:'Aucune avance ni faux quota futur',nodeSetup:'Configuration du nœud',configureContribution:'Configurer la plage de contribution',apiProvider:'Fournisseur API',model:'Modèle',idleWindow:'Plage de partage inactive',windowNight:'00:00–08:00 · heure locale',windowWork:'09:00–18:00 · heure locale',windowWeekend:'Week-end seulement',dailyCap:'Plafond quotidien',personalPriority:'Requêtes personnelles prioritaires',personalPriorityCopy:'Le partage s’arrête dès que votre activité est détectée',generateConnector:'Générer le connecteur local',keyStaysLocal:'Aucune API Key n’est saisie ici. Elle reste dans une variable d’environnement locale.',waitingSetup:'En attente de configuration',nodeReady:'Nœud prêt',localAgent:'Agent contributeur local',runLocally:'Exécuter sur votre ordinateur',verifiedTokens:'Contribution vérifiée',earnedCredits:'Crédits gagnés',settlementFormula:'Formule de règlement',formulaCopy:'ACU = tokens vérifiés × poids du modèle',simulateUsage:'Simuler un usage vérifié',demoOnly:'Données de démonstration uniquement. Aucun appel API réel.',verifiedSettlement:'Règlement vérifiable',howBankingWorks:'Comment l’usage devient un crédit conservable',appendOnlyLedger:'Registre en ajout seul',flowLocalKey:'Clé conservée localement',flowLocalKeyCopy:'L’agent lit une variable d’environnement locale.',flowIdleRoute:'Servir au repos',flowIdleRouteCopy:'Routage limité à la plage et au plafond autorisés.',flowReceipt:'Vérifier le reçu d’usage',flowReceiptCopy:'Enregistrer modèle, entrée, sortie et heure.',flowMint:'Créditer les ACU',flowMintCopy:'Les utiliser plus tard via les règles de routage.',receiptId:'Reçu',actualUsage:'Usage réel',creditChange:'Variation des crédits',status:'Statut',noReceipts:'Les reçus vérifiés apparaîtront ici après le démarrage du nœud.',verified:'Vérifié',connectorReady:'Connecteur local généré',usageVerified:'Usage vérifié et crédité',commandCopied:'Commande copiée'});
Object.assign(i18n.es, {navProviders:'Aportar nodo API',contributeIdle:'Aportar cuota ociosa',contributionNode:'Nodo de aportación',contributeTitle:'Convierte el uso API atendido en horas ociosas en créditos para después.',contributeCopy:'El nodo local solo trabaja en la franja elegida. El uso de tokens verificado se registra como crédito interno duradero.',settleAfterUse:'Liquidar tras el uso',noAdvanceMint:'Sin anticipos ni cuota futura inventada',nodeSetup:'Configuración del nodo',configureContribution:'Configurar franja de aportación',apiProvider:'Proveedor API',model:'Modelo',idleWindow:'Franja de uso compartido',windowNight:'00:00–08:00 · hora local',windowWork:'09:00–18:00 · hora local',windowWeekend:'Solo fines de semana',dailyCap:'Límite diario',personalPriority:'Solicitudes propias siempre primero',personalPriorityCopy:'El uso compartido se pausa al detectar tu actividad',generateConnector:'Generar conector local',keyStaysLocal:'No se introduce ninguna API Key aquí. Se guarda solo en una variable de entorno local.',waitingSetup:'Esperando configuración',nodeReady:'Nodo listo',localAgent:'Agente local de aportación',runLocally:'Ejecutar en tu ordenador',verifiedTokens:'Aportación verificada',earnedCredits:'Créditos ganados',settlementFormula:'Fórmula de liquidación',formulaCopy:'ACU = tokens verificados × peso del modelo',simulateUsage:'Simular uso verificado',demoOnly:'Solo datos de demostración. No se realiza ninguna solicitud API real.',verifiedSettlement:'Liquidación verificable',howBankingWorks:'Cómo el uso se convierte en crédito guardable',appendOnlyLedger:'Registro solo anexable',flowLocalKey:'La clave queda local',flowLocalKeyCopy:'El agente lee una variable de entorno local.',flowIdleRoute:'Atender en horas ociosas',flowIdleRouteCopy:'Enrutar solo dentro de la franja y el límite.',flowReceipt:'Verificar recibo de uso',flowReceiptCopy:'Registrar modelo, entrada, salida y hora.',flowMint:'Abonar ACU',flowMintCopy:'Gastarlos después mediante reglas de enrutamiento.',receiptId:'Recibo',actualUsage:'Uso real',creditChange:'Cambio de créditos',status:'Estado',noReceipts:'Los recibos de uso verificados aparecerán aquí al iniciar el nodo.',verified:'Verificado',connectorReady:'Conector local generado',usageVerified:'Uso verificado y abonado',commandCopied:'Comando copiado'});
Object.assign(i18n.pt, {navProviders:'Contribuir nó de API',contributeIdle:'Contribuir cota ociosa',contributionNode:'Nó de contribuição',contributeTitle:'Transforme uso de API em horários ociosos em créditos para usar depois.',contributeCopy:'O nó local trabalha apenas na janela escolhida. O uso verificado de tokens vira crédito interno duradouro.',settleAfterUse:'Liquidar após o uso',noAdvanceMint:'Sem adiantamento ou cota futura inventada',nodeSetup:'Configuração do nó',configureContribution:'Configurar janela de contribuição',apiProvider:'Provedor de API',model:'Modelo',idleWindow:'Janela de compartilhamento',windowNight:'00:00–08:00 · hora local',windowWork:'09:00–18:00 · hora local',windowWeekend:'Somente fins de semana',dailyCap:'Limite diário',personalPriority:'Solicitações pessoais sempre primeiro',personalPriorityCopy:'O compartilhamento pausa ao detectar sua atividade',generateConnector:'Gerar conector local',keyStaysLocal:'Nenhuma API Key é inserida aqui. Ela fica apenas em uma variável de ambiente local.',waitingSetup:'Aguardando configuração',nodeReady:'Nó pronto',localAgent:'Agente local de contribuição',runLocally:'Executar no seu computador',verifiedTokens:'Contribuição verificada',earnedCredits:'Créditos ganhos',settlementFormula:'Fórmula de liquidação',formulaCopy:'ACU = tokens verificados × peso do modelo',simulateUsage:'Simular uso verificado',demoOnly:'Somente dados de demonstração. Nenhuma chamada de API real.',verifiedSettlement:'Liquidação verificável',howBankingWorks:'Como o uso vira crédito armazenável',appendOnlyLedger:'Registro somente de acréscimo',flowLocalKey:'Chave permanece local',flowLocalKeyCopy:'O agente lê uma variável de ambiente local.',flowIdleRoute:'Atender no tempo ocioso',flowIdleRouteCopy:'Roteie apenas dentro da janela e do limite.',flowReceipt:'Verificar recibo de uso',flowReceiptCopy:'Registrar modelo, entrada, saída e hora.',flowMint:'Creditar ACU',flowMintCopy:'Use depois pelas regras de roteamento.',receiptId:'Recibo',actualUsage:'Uso real',creditChange:'Variação de crédito',status:'Status',noReceipts:'Recibos de uso verificados aparecerão aqui após iniciar o nó.',verified:'Verificado',connectorReady:'Conector local gerado',usageVerified:'Uso verificado e creditado',commandCopied:'Comando copiado'});
Object.assign(i18n.it, {navProviders:'Contribuisci nodo API',contributeIdle:'Contribuisci quota inattiva',contributionNode:'Nodo di contribuzione',contributeTitle:'Trasforma l’uso API servito nei periodi inattivi in crediti utilizzabili dopo.',contributeCopy:'Il nodo locale lavora solo nella finestra scelta. L’uso token verificato viene registrato come credito interno durevole.',settleAfterUse:'Regola dopo l’uso',noAdvanceMint:'Nessun anticipo o quota futura inventata',nodeSetup:'Configurazione nodo',configureContribution:'Configura finestra di contribuzione',apiProvider:'Provider API',model:'Modello',idleWindow:'Finestra di condivisione',windowNight:'00:00–08:00 · ora locale',windowWork:'09:00–18:00 · ora locale',windowWeekend:'Solo fine settimana',dailyCap:'Limite giornaliero',personalPriority:'Richieste personali sempre prima',personalPriorityCopy:'La condivisione si ferma appena rileva la tua attività',generateConnector:'Genera connettore locale',keyStaysLocal:'Qui non si inserisce alcuna API Key. Rimane solo in una variabile d’ambiente locale.',waitingSetup:'In attesa di configurazione',nodeReady:'Nodo pronto',localAgent:'Agente locale di contribuzione',runLocally:'Esegui sul tuo computer',verifiedTokens:'Contributo verificato',earnedCredits:'Crediti guadagnati',settlementFormula:'Formula di regolamento',formulaCopy:'ACU = token verificati × peso modello',simulateUsage:'Simula uso verificato',demoOnly:'Solo dati dimostrativi. Nessuna richiesta API reale.',verifiedSettlement:'Regolamento verificabile',howBankingWorks:'Come l’uso diventa credito conservabile',appendOnlyLedger:'Registro solo append',flowLocalKey:'Chiave conservata in locale',flowLocalKeyCopy:'L’agente legge una variabile d’ambiente locale.',flowIdleRoute:'Servi nei periodi inattivi',flowIdleRouteCopy:'Instrada solo nella finestra e nel limite.',flowReceipt:'Verifica ricevuta d’uso',flowReceiptCopy:'Registra modello, input, output e ora.',flowMint:'Accredita ACU',flowMintCopy:'Usali dopo tramite le regole di instradamento.',receiptId:'Ricevuta',actualUsage:'Uso effettivo',creditChange:'Variazione crediti',status:'Stato',noReceipts:'Le ricevute verificate appariranno qui dopo l’avvio del nodo.',verified:'Verificato',connectorReady:'Connettore locale generato',usageVerified:'Uso verificato e accreditato',commandCopied:'Comando copiato'});

Object.assign(i18n['zh-CN'], {myBankedCredits:'我的已存积分',ledgerTitle:'每一笔贡献和消费，都能对得上。',ledgerCopy:'只有经过验证的真实用量才会入账，后续消费同样保留模型、token 和时间记录。',ledgerIntegrity:'账本完整性',localPersistence:'本地持久保存',totalEarned:'累计存入',totalSpent:'累计消费',currentBalance:'当前余额',auditTrail:'审计轨迹',allTransactions:'全部流水',filterTransactions:'筛选',filterAll:'全部',filterEarned:'存入',filterSpent:'消费',transactionId:'流水号',transactionType:'类型',transactionTime:'时间',ledgerEmpty:'还没有账本记录',ledgerEmptyCopy:'先贡献一笔已验证用量，或使用 ACU 完成请求。',earnedType:'贡献存入',spentType:'路由消费',payWithCredits:'使用 ACU 执行',creditsRequired:'需要 ACU',insufficientCredits:'ACU 余额不足，请先贡献已验证用量',requestPaid:'请求已使用 ACU 结算'});
Object.assign(i18n['zh-TW'], {myBankedCredits:'我的已存點數',ledgerTitle:'每一筆貢獻與消費，都能對得上。',ledgerCopy:'只有驗證過的真實用量才會入帳，消費也保留模型、token 與時間記錄。',ledgerIntegrity:'帳本完整性',localPersistence:'本地持久保存',totalEarned:'累計存入',totalSpent:'累計消費',currentBalance:'當前餘額',auditTrail:'稽核軌跡',allTransactions:'全部流水',filterTransactions:'篩選',filterAll:'全部',filterEarned:'存入',filterSpent:'消費',transactionId:'流水號',transactionType:'類型',transactionTime:'時間',ledgerEmpty:'尚無帳本記錄',ledgerEmptyCopy:'先貢獻一筆已驗證用量，或使用 ACU 完成請求。',earnedType:'貢獻存入',spentType:'路由消費',payWithCredits:'使用 ACU 執行',creditsRequired:'需要 ACU',insufficientCredits:'ACU 餘額不足，請先貢獻已驗證用量',requestPaid:'請求已使用 ACU 結算'});
Object.assign(i18n.en, {myBankedCredits:'My banked credits',ledgerTitle:'Every contribution and spend reconciles.',ledgerCopy:'Only verified real usage is credited. Later spending keeps its model, token, and time record too.',ledgerIntegrity:'Ledger integrity',localPersistence:'Persisted locally',totalEarned:'Total earned',totalSpent:'Total spent',currentBalance:'Current balance',auditTrail:'Audit trail',allTransactions:'All transactions',filterTransactions:'Filter',filterAll:'All',filterEarned:'Earned',filterSpent:'Spent',transactionId:'Transaction',transactionType:'Type',transactionTime:'Time',ledgerEmpty:'No ledger records yet',ledgerEmptyCopy:'Contribute verified usage first, or complete a request with ACU.',earnedType:'Contribution earned',spentType:'Routing spend',payWithCredits:'Run with ACU',creditsRequired:'ACU required',insufficientCredits:'Not enough ACU. Contribute verified usage first.',requestPaid:'Request settled with ACU'});
Object.assign(i18n.ja, {myBankedCredits:'保存済みクレジット',ledgerTitle:'提供と利用をすべて照合。',ledgerCopy:'検証済みの実利用のみ記帳し、消費時もモデル、token、時刻を保存します。',ledgerIntegrity:'台帳の完全性',localPersistence:'ローカルに永続保存',totalEarned:'累計獲得',totalSpent:'累計利用',currentBalance:'現在残高',auditTrail:'監査記録',allTransactions:'全取引',filterTransactions:'絞り込み',filterAll:'すべて',filterEarned:'獲得',filterSpent:'利用',transactionId:'取引 ID',transactionType:'種類',transactionTime:'時刻',ledgerEmpty:'台帳記録はまだありません',ledgerEmptyCopy:'検証済み利用を提供するか、ACU でリクエストを実行してください。',earnedType:'提供による獲得',spentType:'ルーティング利用',payWithCredits:'ACU で実行',creditsRequired:'必要 ACU',insufficientCredits:'ACU 残高が不足しています。',requestPaid:'ACU でリクエストを精算しました'});
Object.assign(i18n.ko, {myBankedCredits:'보관된 크레딧',ledgerTitle:'모든 기여와 사용을 대조합니다.',ledgerCopy:'검증된 실제 사용량만 기록하고 지출에도 모델, token, 시간을 남깁니다.',ledgerIntegrity:'원장 무결성',localPersistence:'로컬 영구 저장',totalEarned:'총 적립',totalSpent:'총 사용',currentBalance:'현재 잔액',auditTrail:'감사 기록',allTransactions:'전체 거래',filterTransactions:'필터',filterAll:'전체',filterEarned:'적립',filterSpent:'사용',transactionId:'거래 ID',transactionType:'유형',transactionTime:'시간',ledgerEmpty:'원장 기록이 없습니다',ledgerEmptyCopy:'검증된 사용량을 기여하거나 ACU로 요청을 완료하세요.',earnedType:'기여 적립',spentType:'라우팅 사용',payWithCredits:'ACU로 실행',creditsRequired:'필요 ACU',insufficientCredits:'ACU 잔액이 부족합니다.',requestPaid:'ACU로 요청을 결제했습니다'});
Object.assign(i18n.de, {myBankedCredits:'Mein gespeichertes Guthaben',ledgerTitle:'Jeder Beitrag und Verbrauch ist abstimmbar.',ledgerCopy:'Nur verifizierte echte Nutzung wird gutgeschrieben. Verbrauch speichert ebenfalls Modell, Token und Zeit.',ledgerIntegrity:'Buchintegrität',localPersistence:'Lokal dauerhaft gespeichert',totalEarned:'Gesamt verdient',totalSpent:'Gesamt verbraucht',currentBalance:'Aktueller Saldo',auditTrail:'Prüfpfad',allTransactions:'Alle Buchungen',filterTransactions:'Filtern',filterAll:'Alle',filterEarned:'Verdient',filterSpent:'Verbraucht',transactionId:'Buchung',transactionType:'Typ',transactionTime:'Zeit',ledgerEmpty:'Noch keine Buchungen',ledgerEmptyCopy:'Zuerst verifizierte Nutzung beitragen oder eine Anfrage mit ACU ausführen.',earnedType:'Beitrag verdient',spentType:'Routing-Verbrauch',payWithCredits:'Mit ACU ausführen',creditsRequired:'Benötigte ACU',insufficientCredits:'Nicht genug ACU. Bitte zuerst Nutzung beitragen.',requestPaid:'Anfrage mit ACU abgerechnet'});
Object.assign(i18n.fr, {myBankedCredits:'Mes crédits conservés',ledgerTitle:'Chaque contribution et dépense se rapproche.',ledgerCopy:'Seul l’usage réel vérifié est crédité. Les dépenses gardent aussi modèle, tokens et heure.',ledgerIntegrity:'Intégrité du registre',localPersistence:'Conservé localement',totalEarned:'Total gagné',totalSpent:'Total dépensé',currentBalance:'Solde actuel',auditTrail:'Piste d’audit',allTransactions:'Toutes les opérations',filterTransactions:'Filtrer',filterAll:'Toutes',filterEarned:'Gagnées',filterSpent:'Dépensées',transactionId:'Opération',transactionType:'Type',transactionTime:'Heure',ledgerEmpty:'Aucune opération',ledgerEmptyCopy:'Contribuez un usage vérifié ou terminez une requête avec des ACU.',earnedType:'Contribution gagnée',spentType:'Dépense de routage',payWithCredits:'Exécuter avec ACU',creditsRequired:'ACU requis',insufficientCredits:'Solde ACU insuffisant.',requestPaid:'Requête réglée avec des ACU'});
Object.assign(i18n.es, {myBankedCredits:'Mis créditos guardados',ledgerTitle:'Cada aportación y gasto cuadra.',ledgerCopy:'Solo se abona uso real verificado. El gasto también conserva modelo, tokens y hora.',ledgerIntegrity:'Integridad del registro',localPersistence:'Guardado localmente',totalEarned:'Total ganado',totalSpent:'Total gastado',currentBalance:'Saldo actual',auditTrail:'Rastro de auditoría',allTransactions:'Todas las operaciones',filterTransactions:'Filtrar',filterAll:'Todas',filterEarned:'Ganadas',filterSpent:'Gastadas',transactionId:'Operación',transactionType:'Tipo',transactionTime:'Hora',ledgerEmpty:'Aún no hay operaciones',ledgerEmptyCopy:'Aporta uso verificado o completa una solicitud con ACU.',earnedType:'Aportación ganada',spentType:'Gasto de enrutamiento',payWithCredits:'Ejecutar con ACU',creditsRequired:'ACU necesarios',insufficientCredits:'Saldo ACU insuficiente.',requestPaid:'Solicitud liquidada con ACU'});
Object.assign(i18n.pt, {myBankedCredits:'Meus créditos guardados',ledgerTitle:'Toda contribuição e gasto pode ser conferido.',ledgerCopy:'Somente uso real verificado recebe crédito. O gasto também registra modelo, tokens e hora.',ledgerIntegrity:'Integridade do registro',localPersistence:'Salvo localmente',totalEarned:'Total ganho',totalSpent:'Total gasto',currentBalance:'Saldo atual',auditTrail:'Trilha de auditoria',allTransactions:'Todas as transações',filterTransactions:'Filtrar',filterAll:'Todas',filterEarned:'Ganhos',filterSpent:'Gastos',transactionId:'Transação',transactionType:'Tipo',transactionTime:'Hora',ledgerEmpty:'Ainda não há transações',ledgerEmptyCopy:'Contribua uso verificado ou conclua uma solicitação com ACU.',earnedType:'Contribuição ganha',spentType:'Gasto de roteamento',payWithCredits:'Executar com ACU',creditsRequired:'ACU necessários',insufficientCredits:'Saldo ACU insuficiente.',requestPaid:'Solicitação liquidada com ACU'});
Object.assign(i18n.it, {myBankedCredits:'I miei crediti conservati',ledgerTitle:'Ogni contributo e spesa torna.',ledgerCopy:'Solo l’uso reale verificato viene accreditato. Anche la spesa conserva modello, token e ora.',ledgerIntegrity:'Integrità del registro',localPersistence:'Salvato localmente',totalEarned:'Totale guadagnato',totalSpent:'Totale speso',currentBalance:'Saldo attuale',auditTrail:'Traccia di audit',allTransactions:'Tutte le operazioni',filterTransactions:'Filtra',filterAll:'Tutte',filterEarned:'Guadagnate',filterSpent:'Spese',transactionId:'Operazione',transactionType:'Tipo',transactionTime:'Ora',ledgerEmpty:'Ancora nessuna operazione',ledgerEmptyCopy:'Contribuisci uso verificato o completa una richiesta con ACU.',earnedType:'Contributo guadagnato',spentType:'Spesa di instradamento',payWithCredits:'Esegui con ACU',creditsRequired:'ACU necessari',insufficientCredits:'Saldo ACU insufficiente.',requestPaid:'Richiesta regolata con ACU'});
Object.assign(i18n['zh-CN'], {pageTitle:'weavetoken · AI 容量清算网络',brandCaption:'AI 容量清算网络',heroTitle:'让 Token 流动，<br /><em>让价值留存。</em>',heroCopy:'让闲置 AI 额度流向有需要的人。经核验的实际用量可换成 ACU，长期留存，也可在平台内流转。',viewReserve:'查看容量储备',networkThesisLabel:'产品定位',networkThesisTitle:'不是又一个 Gateway，而是 AI 容量的清算层。',networkThesisCopy:'Gateway 只决定请求去哪里；weavetoken 还要回答谁贡献了容量、获得多少未来调用权，以及谁来兑付。',reserveTarget:'储备目标 ≥ 120%',verifiedCapacity:'已验证容量',verifiedCapacityCopy:'只对已完成的真实 API 用量入账。',durableRight:'持久调用权',durableRightCopy:'ACU 不随原额度周期过期，不可提现或转售。',capacityBacked:'容量支持兑付',capacityBackedCopy:'优先路由活跃节点，不足时由储备容量或队列承接。',complianceCopy:'weavetoken 只调度明确授权的 API 容量，不绕过供应商的账户、速率、地域或周期限制。ACU 仅支持站内账户转账，不可提现或转售。'});
Object.assign(i18n['zh-TW'], {pageTitle:'weavetoken · AI 容量清算網路',brandCaption:'AI 容量清算網路',heroTitle:'讓 Token 流動，<br /><em>讓價值留存。</em>',heroCopy:'讓閒置 AI 額度流向有需要的人。經驗證的實際用量可換成 ACU，長期留存，也可在平台內流轉。',viewReserve:'查看容量儲備',networkThesisLabel:'產品定位',networkThesisTitle:'不是另一個 Gateway，而是 AI 容量的清算層。',networkThesisCopy:'Gateway 只決定請求去哪裡；weavetoken 還記錄誰貢獻、獲得多少未來呼叫權，以及誰來兌付。',reserveTarget:'儲備目標 ≥ 120%',verifiedCapacity:'已驗證容量',verifiedCapacityCopy:'只對已完成的真實 API 用量入帳。',durableRight:'持久呼叫權',durableRightCopy:'ACU 不隨原額度週期過期，不可提現或轉售。',capacityBacked:'容量支持兌付',capacityBackedCopy:'優先路由活躍節點，不足時由儲備或佇列承接。',complianceCopy:'weavetoken 僅調度明確授權的 API 容量，不繞過供應商的帳戶、速率、地區或週期限制。ACU 僅支援站內帳戶轉帳，不可提現或轉售。'});
Object.assign(i18n.en, {pageTitle:'weavetoken · AI capacity clearing network',brandCaption:'AI capacity clearing network',heroTitle:'Keep tokens moving.<br /><em>Keep their value.</em>',heroCopy:'Put unused AI capacity to work. Verified usage earns ACU you can keep and transfer on the platform.',viewReserve:'View capacity reserve',networkThesisLabel:'Product thesis',networkThesisTitle:'Not another gateway—the clearing layer for AI capacity.',networkThesisCopy:'Gateways decide where requests go. weavetoken also records who supplied capacity, what future inference they earned, and how it will be fulfilled.',reserveTarget:'Reserve target ≥ 120%',verifiedCapacity:'Verified capacity',verifiedCapacityCopy:'Credit only completed, verifiable API usage.',durableRight:'Durable inference right',durableRightCopy:'ACU outlives the source cycle and cannot be cashed out or resold.',capacityBacked:'Capacity-backed redemption',capacityBackedCopy:'Use active nodes first, then reserve capacity or a queue.',complianceCopy:'weavetoken routes only explicitly authorized API capacity and never bypasses provider account, rate, region, or cycle limits. ACU supports internal account transfers only and cannot be cashed out or resold.'});
Object.assign(i18n.ja, {pageTitle:'weavetoken · AI 容量清算ネットワーク',brandCaption:'AI 容量清算ネットワーク',heroTitle:'トークンを巡らせ、<br /><em>価値を残す。</em>',heroCopy:'余った AI 利用枠を必要な人へ。確認済みの使用量は、保有・移転できる ACU に換えられます。',viewReserve:'容量備蓄を表示',networkThesisLabel:'製品ポジション',networkThesisTitle:'単なる Gateway ではなく、AI 容量の清算層。',networkThesisCopy:'Gateway は行き先を決めます。weavetoken は提供者、獲得した将来利用権、兑付元も記録します。',reserveTarget:'備蓄目標 ≥ 120%',verifiedCapacity:'検証済み容量',verifiedCapacityCopy:'完了した実 API 利用だけを記帳。',durableRight:'持続する推論権',durableRightCopy:'ACU は元周期の後も有効で、現金化・転売不可。',capacityBacked:'容量裏付け兑付',capacityBackedCopy:'稼働ノード、備蓄容量、キューの順で処理。',complianceCopy:'weavetoken は明示許可された API 容量だけを調度し、アカウント、レート、地域、周期制限を回避しません。ACU は譲渡・現金化不可のサービス利用権です。'});
Object.assign(i18n.ko, {pageTitle:'weavetoken · AI 용량 청산 네트워크',brandCaption:'AI 용량 청산 네트워크',heroTitle:'토큰은 흐르게,<br /><em>가치는 오래 남게.</em>',heroCopy:'남는 AI 용량을 필요한 사람에게 연결하세요. 검증된 사용량은 보유하고 이전할 수 있는 ACU로 전환됩니다.',viewReserve:'용량 준비금 보기',networkThesisLabel:'제품 포지셔닝',networkThesisTitle:'다른 Gateway가 아닌 AI 용량 청산 계층.',networkThesisCopy:'Gateway는 요청 경로를 결정합니다. weavetoken는 공급자, 미래 추론권, 이행 주체까지 기록합니다.',reserveTarget:'준비 목표 ≥ 120%',verifiedCapacity:'검증된 용량',verifiedCapacityCopy:'완료되고 검증된 API 사용량만 적립.',durableRight:'지속 추론권',durableRightCopy:'ACU는 원래 주기 후에도 유효하며 현금화·재판매 불가.',capacityBacked:'용량 기반 이행',capacityBackedCopy:'활성 노드, 예비 용량, 대기열 순으로 처리.',complianceCopy:'weavetoken는 명시적으로 승인된 API 용량만 조정하며 계정, 속도, 지역, 주기 제한을 우회하지 않습니다. ACU는 양도·현금화 불가 서비스 사용권입니다.'});
Object.assign(i18n.de, {pageTitle:'weavetoken · KI-Kapazitäts-Clearingnetz',brandCaption:'KI-Kapazitäts-Clearingnetz',heroTitle:'Token im Umlauf.<br /><em>Wert, der bleibt.</em>',heroCopy:'Teile freie KI-Kapazität. Verifizierte Nutzung wird in ACU umgerechnet, die du behalten und übertragen kannst.',viewReserve:'Kapazitätsreserve ansehen',networkThesisLabel:'Produktpositionierung',networkThesisTitle:'Kein weiteres Gateway, sondern die Clearing-Schicht für KI-Kapazität.',networkThesisCopy:'Gateways bestimmen das Ziel. weavetoken erfasst auch Anbieter, verdiente künftige Inferenz und deren Erfüllung.',reserveTarget:'Reserveziel ≥ 120%',verifiedCapacity:'Verifizierte Kapazität',verifiedCapacityCopy:'Nur abgeschlossene, prüfbare API-Nutzung wird gutgeschrieben.',durableRight:'Dauerhaftes Inferenzrecht',durableRightCopy:'ACU überdauert den Quellzyklus und ist nicht auszahl- oder verkaufbar.',capacityBacked:'Kapazitätsgedeckte Einlösung',capacityBackedCopy:'Zuerst aktive Knoten, dann Reserve oder Warteschlange.',complianceCopy:'weavetoken routet nur ausdrücklich autorisierte API-Kapazität und umgeht keine Konto-, Raten-, Regions- oder Zyklusgrenzen. ACU ist ein nicht übertragbares, nicht auszahlbares Nutzungsrecht.'});
Object.assign(i18n.fr, {pageTitle:'weavetoken · Réseau de compensation de capacité IA',brandCaption:'Réseau de compensation de capacité IA',heroTitle:'Les tokens circulent.<br /><em>La valeur reste.</em>',heroCopy:'Partagez votre capacité IA inutilisée. Les usages vérifiés donnent droit à des ACU que vous pouvez conserver et transférer.',viewReserve:'Voir la réserve de capacité',networkThesisLabel:'Positionnement produit',networkThesisTitle:'Pas une autre Gateway : la couche de compensation de la capacité IA.',networkThesisCopy:'Les passerelles choisissent la destination. weavetoken enregistre aussi qui fournit, quelle inférence future est acquise et comment elle sera honorée.',reserveTarget:'Objectif de réserve ≥ 120%',verifiedCapacity:'Capacité vérifiée',verifiedCapacityCopy:'Seul l’usage API achevé et vérifiable est crédité.',durableRight:'Droit d’inférence durable',durableRightCopy:'Les ACU survivent au cycle source, sans retrait ni revente.',capacityBacked:'Rachat garanti par la capacité',capacityBackedCopy:'Nœuds actifs d’abord, puis réserve ou file d’attente.',complianceCopy:'weavetoken ne route que la capacité API explicitement autorisée et ne contourne aucune limite de compte, débit, région ou cycle. ACU est un droit de service non transférable et non encaissable.'});
Object.assign(i18n.es, {pageTitle:'weavetoken · Red de compensación de capacidad de IA',brandCaption:'Red de compensación de capacidad de IA',heroTitle:'Los tokens circulan.<br /><em>El valor permanece.</em>',heroCopy:'Comparte capacidad de IA sin usar. El uso verificado se convierte en ACU que puedes conservar y transferir.',viewReserve:'Ver reserva de capacidad',networkThesisLabel:'Posicionamiento',networkThesisTitle:'No es otra Gateway: es la capa de compensación de capacidad de IA.',networkThesisCopy:'Las pasarelas deciden el destino. weavetoken también registra quién aportó, qué inferencia futura ganó y cómo se cumplirá.',reserveTarget:'Objetivo de reserva ≥ 120%',verifiedCapacity:'Capacidad verificada',verifiedCapacityCopy:'Solo se abona uso API completado y verificable.',durableRight:'Derecho de inferencia duradero',durableRightCopy:'Las ACU sobreviven al ciclo de origen y no se retiran ni revenden.',capacityBacked:'Canje respaldado por capacidad',capacityBackedCopy:'Primero nodos activos; después reserva o cola.',complianceCopy:'weavetoken solo enruta capacidad API autorizada y no elude límites de cuenta, velocidad, región o ciclo. ACU es un derecho de servicio no transferible y no canjeable por dinero.'});
Object.assign(i18n.pt, {pageTitle:'weavetoken · Rede de compensação de capacidade de IA',brandCaption:'Rede de compensação de capacidade de IA',heroTitle:'Os tokens circulam.<br /><em>O valor permanece.</em>',heroCopy:'Compartilhe capacidade de IA ociosa. O uso verificado rende ACU que você pode guardar e transferir.',viewReserve:'Ver reserva de capacidade',networkThesisLabel:'Posicionamento',networkThesisTitle:'Não é outro Gateway, mas a camada de compensação da capacidade de IA.',networkThesisCopy:'Gateways escolhem o destino. weavetoken também registra quem forneceu, qual inferência futura ganhou e como será cumprida.',reserveTarget:'Meta de reserva ≥ 120%',verifiedCapacity:'Capacidade verificada',verifiedCapacityCopy:'Somente uso de API concluído e verificável recebe crédito.',durableRight:'Direito de inferência durável',durableRightCopy:'ACU sobrevive ao ciclo de origem, sem saque ou revenda.',capacityBacked:'Resgate lastreado em capacidade',capacityBackedCopy:'Primeiro nós ativos; depois reserva ou fila.',complianceCopy:'weavetoken roteia apenas capacidade API autorizada e não contorna limites de conta, taxa, região ou ciclo. ACU é um direito de serviço intransferível e não sacável.'});
Object.assign(i18n.it, {pageTitle:'weavetoken · Rete di compensazione della capacità IA',brandCaption:'Rete di compensazione della capacità IA',heroTitle:'I token circolano.<br /><em>Il valore rimane.</em>',heroCopy:'Condividi la capacità IA inutilizzata. L’utilizzo verificato genera ACU che puoi conservare e trasferire.',viewReserve:'Vedi riserva di capacità',networkThesisLabel:'Posizionamento',networkThesisTitle:'Non un altro Gateway, ma il livello di compensazione della capacità IA.',networkThesisCopy:'I gateway scelgono la destinazione. weavetoken registra anche chi fornisce, quale inferenza futura guadagna e come sarà onorata.',reserveTarget:'Obiettivo riserva ≥ 120%',verifiedCapacity:'Capacità verificata',verifiedCapacityCopy:'Solo l’uso API completato e verificabile viene accreditato.',durableRight:'Diritto di inferenza durevole',durableRightCopy:'ACU supera il ciclo di origine e non è prelevabile o rivendibile.',capacityBacked:'Riscatto coperto da capacità',capacityBackedCopy:'Prima nodi attivi, poi riserva o coda.',complianceCopy:'weavetoken instrada solo capacità API autorizzata e non aggira limiti di account, velocità, regione o ciclo. ACU è un diritto di servizio non trasferibile e non monetizzabile.'});
Object.assign(i18n['zh-CN'], {navPools:'容量储备',sharedPoolsLabel:'容量储备',myBankedCredits:'我的已存 ACU'});
Object.assign(i18n['zh-TW'], {navPools:'容量儲備',sharedPoolsLabel:'容量儲備',myBankedCredits:'我的已存 ACU'});
Object.assign(i18n.en, {navPools:'Capacity reserve',sharedPoolsLabel:'Capacity reserve',myBankedCredits:'My banked ACU'});
Object.assign(i18n.ja, {navPools:'容量備蓄',sharedPoolsLabel:'容量備蓄',myBankedCredits:'保存済み ACU'});
Object.assign(i18n.ko, {navPools:'용량 준비금',sharedPoolsLabel:'용량 준비금',myBankedCredits:'보관된 ACU'});
Object.assign(i18n.de, {navPools:'Kapazitätsreserve',sharedPoolsLabel:'Kapazitätsreserve',myBankedCredits:'Meine gespeicherten ACU'});
Object.assign(i18n.fr, {navPools:'Réserve de capacité',sharedPoolsLabel:'Réserve de capacité',myBankedCredits:'Mes ACU conservées'});
Object.assign(i18n.es, {navPools:'Reserva de capacidad',sharedPoolsLabel:'Reserva de capacidad',myBankedCredits:'Mis ACU guardadas'});
Object.assign(i18n.pt, {navPools:'Reserva de capacidade',sharedPoolsLabel:'Reserva de capacidade',myBankedCredits:'Minhas ACU guardadas'});
Object.assign(i18n.it, {navPools:'Riserva di capacità',sharedPoolsLabel:'Riserva di capacità',myBankedCredits:'Le mie ACU conservate'});
Object.assign(i18n['zh-CN'], {modalHowTitle:'三步把闲置容量变成未来调用权',modalHowCopy:'1. 授权 API 节点  2. 完成真实请求并验证用量  3. 获得 ACU，以后由全网容量兑付。',flowTitle:'容量如何跨周期流动',flowCopy:'当期闲置容量 → 真实请求 → 已验证 ACU → 未来模型调用。保存的是调用权，不是过期的原额度。'});
Object.assign(i18n['zh-TW'], {modalHowTitle:'三步把閒置容量變成未來呼叫權',modalHowCopy:'1. 授權 API 節點  2. 完成真實請求並驗證用量  3. 獲得 ACU，以後由全網容量兌付。',flowTitle:'容量如何跨週期流動',flowCopy:'當期閒置容量 → 真實請求 → 已驗證 ACU → 未來模型呼叫。保存的是呼叫權，不是過期的原額度。'});
Object.assign(i18n.en, {modalHowTitle:'Three steps from idle capacity to future inference',modalHowCopy:'1. Authorize an API node  2. Serve a real request and verify usage  3. Earn ACU redeemable from future network capacity.',flowTitle:'How capacity moves across cycles',flowCopy:'Current idle capacity → real request → verified ACU → future inference. The durable asset is a service right, not expired provider quota.'});
Object.assign(i18n.ja, {modalHowTitle:'余剩容量を将来推論に変える3ステップ',modalHowCopy:'1. API ノードを許可  2. 実リクエストを処理し利用を検証  3. 将来のネット容量で使える ACU を獲得。',flowTitle:'容量が周期を越えて流れる方法',flowCopy:'現在の余剩容量 → 実リクエスト → 検証済み ACU → 将来推論。保存するのは利用権です。'});
Object.assign(i18n.ko, {modalHowTitle:'유휴 용량을 미래 추론으로 바꾸는 3단계',modalHowCopy:'1. API 노드 승인  2. 실제 요청 처리 및 사용량 검증  3. 미래 네트워크 용량으로 쓸 ACU 획득.',flowTitle:'용량이 주기를 넘어 흐르는 방식',flowCopy:'현재 유휴 용량 → 실제 요청 → 검증 ACU → 미래 추론. 저장되는 것은 서비스 사용권입니다.'});
Object.assign(i18n.de, {modalHowTitle:'In drei Schritten von Leerlauf zu künftiger Inferenz',modalHowCopy:'1. API-Knoten autorisieren  2. Echte Anfrage bedienen und Nutzung prüfen  3. ACU für künftige Netzkapazität verdienen.',flowTitle:'So fließt Kapazität über Zyklen',flowCopy:'Aktuelle Leerlaufkapazität → echte Anfrage → verifizierte ACU → künftige Inferenz. Gespeichert wird das Nutzungsrecht.'});
Object.assign(i18n.fr, {modalHowTitle:'Trois étapes de la capacité inactive à l’inférence future',modalHowCopy:'1. Autoriser un nœud API  2. Servir une vraie requête et vérifier l’usage  3. Gagner des ACU utilisables sur la capacité future.',flowTitle:'Comment la capacité traverse les cycles',flowCopy:'Capacité inactive actuelle → vraie requête → ACU vérifiées → inférence future. Le droit de service est conservé.'});
Object.assign(i18n.es, {modalHowTitle:'Tres pasos de capacidad ociosa a inferencia futura',modalHowCopy:'1. Autorizar un nodo API  2. Atender una solicitud real y verificar el uso  3. Ganar ACU para capacidad futura de la red.',flowTitle:'Cómo fluye la capacidad entre ciclos',flowCopy:'Capacidad ociosa actual → solicitud real → ACU verificadas → inferencia futura. Se conserva el derecho de servicio.'});
Object.assign(i18n.pt, {modalHowTitle:'Três etapas da capacidade ociosa à inferência futura',modalHowCopy:'1. Autorizar um nó de API  2. Atender uma solicitação real e verificar o uso  3. Ganhar ACU para capacidade futura da rede.',flowTitle:'Como a capacidade atravessa ciclos',flowCopy:'Capacidade ociosa atual → solicitação real → ACU verificadas → inferência futura. O direito de serviço é preservado.'});
Object.assign(i18n.it, {modalHowTitle:'Tre passaggi dalla capacità inattiva all’inferenza futura',modalHowCopy:'1. Autorizza un nodo API  2. Servi una richiesta reale e verifica l’uso  3. Guadagna ACU per la capacità futura della rete.',flowTitle:'Come la capacità attraversa i cicli',flowCopy:'Capacità inattiva attuale → richiesta reale → ACU verificate → inferenza futura. Si conserva il diritto di servizio.'});
Object.assign(i18n['zh-CN'], {appearance:'显示模式',appearanceCopy:'选择护眼浅色、深色，或跟随设备设置',themeSystem:'自动',themeLight:'浅色',themeDark:'深色',themeChanged:'显示模式已切换'});
Object.assign(i18n['zh-TW'], {appearance:'顯示模式',appearanceCopy:'選擇護眼淺色、深色，或跟隨裝置設定',themeSystem:'自動',themeLight:'淺色',themeDark:'深色',themeChanged:'顯示模式已切換'});
Object.assign(i18n.en, {appearance:'Appearance',appearanceCopy:'Choose eye-friendly light, dark, or follow your device',themeSystem:'Auto',themeLight:'Light',themeDark:'Dark',themeChanged:'Appearance updated'});
Object.assign(i18n.ja, {appearance:'表示モード',appearanceCopy:'目に優しいライト、ダーク、端末設定を選択',themeSystem:'自動',themeLight:'ライト',themeDark:'ダーク',themeChanged:'表示モードを変更しました'});
Object.assign(i18n.ko, {appearance:'화면 모드',appearanceCopy:'눈이 편한 라이트, 다크 또는 기기 설정 사용',themeSystem:'자동',themeLight:'라이트',themeDark:'다크',themeChanged:'화면 모드가 변경됨'});
Object.assign(i18n.de, {appearance:'Darstellung',appearanceCopy:'Augenfreundlich hell, dunkel oder nach Gerät',themeSystem:'Automatisch',themeLight:'Hell',themeDark:'Dunkel',themeChanged:'Darstellung aktualisiert'});
Object.assign(i18n.fr, {appearance:'Apparence',appearanceCopy:'Mode clair confortable, sombre ou réglage de l’appareil',themeSystem:'Auto',themeLight:'Clair',themeDark:'Sombre',themeChanged:'Apparence mise à jour'});
Object.assign(i18n.es, {appearance:'Apariencia',appearanceCopy:'Elige claro cómodo, oscuro o según el dispositivo',themeSystem:'Auto',themeLight:'Claro',themeDark:'Oscuro',themeChanged:'Apariencia actualizada'});
Object.assign(i18n.pt, {appearance:'Aparência',appearanceCopy:'Escolha claro confortável, escuro ou conforme o dispositivo',themeSystem:'Automático',themeLight:'Claro',themeDark:'Escuro',themeChanged:'Aparência atualizada'});
Object.assign(i18n.it, {appearance:'Aspetto',appearanceCopy:'Scegli chiaro riposante, scuro o segui il dispositivo',themeSystem:'Auto',themeLight:'Chiaro',themeDark:'Scuro',themeChanged:'Aspetto aggiornato'});
Object.assign(i18n['zh-CN'], {authKicker:'weavetoken ACCOUNT',authLogin:'登录',authAccount:'账户',authAccountTitle:'账户与安全',authRegister:'注册',authLoginTitle:'登录 weavetoken',authRegisterTitle:'注册 weavetoken',authCopy:'使用邮箱保存你的工作区、ACU 账本和节点设置。',authEmail:'邮箱',authPassword:'密码',authConfirm:'确认密码',authShowPassword:'显示密码',authSessionCopy:'HTTPS 服务端会话已生效',authLogout:'退出登录',authRequired:'请输入邮箱和密码',authPasswordShort:'密码至少需要 10 位',authMismatch:'两次密码不一致',authExists:'该邮箱已注册，请直接登录',authInvalid:'邮箱或密码不正确',authRegistered:'注册成功',authLoggedOut:'已退出登录',signupGiftType:'历史试用赠送',sessionCheckFailed:'网络暂时异常，已保留登录状态，稍后会自动重试'});
Object.assign(i18n.en, {authKicker:'weavetoken ACCOUNT',authLogin:'Log in',authAccount:'Account',authAccountTitle:'Account & security',authRegister:'Sign up',authLoginTitle:'Log in to weavetoken',authRegisterTitle:'Create your weavetoken account',authCopy:'Use your email to save your workspace, ACU ledger, and node settings.',authEmail:'Email',authPassword:'Password',authConfirm:'Confirm password',authShowPassword:'Show password',authSessionCopy:'Secure server session is active',authLogout:'Log out',authRequired:'Enter your email and password',authPasswordShort:'Password must be at least 10 characters',authMismatch:'Passwords do not match',authExists:'This email is already registered. Log in instead.',authInvalid:'Email or password is incorrect',authRegistered:'Account created',authLoggedOut:'Logged out',signupGiftType:'Historical trial grant',sessionCheckFailed:'The network is temporarily unavailable. Your signed-in state was kept and will be checked again.'});
Object.assign(i18n['zh-CN'], {authPhone:'国际手机号（含国家区号，可选）',authPhoneExists:'该手机号已注册',authInvalidPhone:'手机号格式不正确',transferKicker:'站内转账',transferTitle:'按 UID、手机号或邮箱转 ACU。',transferCopy:'转账写入站内哈希链账本，只能用于平台模型服务，不支持提现、转售或公开交易。',transferBadgeUid:'UID / 手机 / 邮箱',transferBadgeChain:'哈希链留痕',transferBadgeInternal:'仅站内 ACU',transferRecipient:'收款账户',transferAmount:'数量',transferMemo:'备注',transferSubmit:'确认转账',transferRecipientRequired:'请输入收款 UID、手机号或邮箱',transferInvalidAmount:'转账数量必须是大于 0 的整数',transferRecipientNotFound:'没有找到这个收款账户',transferSelfError:'不能给自己转账',transferInsufficient:'ACU 余额不足',transferSucceeded:'转账成功',transferInType:'站内转入',transferOutType:'站内转出',transferUnknownPeer:'未知账户',transferNoMemo:'无备注'});
Object.assign(i18n.en, {authPhone:'International phone with country code (optional)',authPhoneExists:'This phone number is already registered',authInvalidPhone:'Phone number format is invalid',transferKicker:'Internal transfer',transferTitle:'Send ACU by UID, phone, or email.',transferCopy:'Transfers are recorded in an internal hash-chain ledger. ACU only redeems platform model service and cannot be withdrawn, resold, or publicly traded.',transferRecipient:'Recipient account',transferAmount:'Amount',transferMemo:'Memo',transferSubmit:'Send transfer',transferRecipientRequired:'Enter a recipient UID, phone, or email',transferInvalidAmount:'Amount must be a positive integer',transferRecipientNotFound:'Recipient account was not found',transferSelfError:'You cannot transfer to yourself',transferInsufficient:'Not enough ACU balance',transferSucceeded:'Transfer completed',transferInType:'Internal transfer in',transferOutType:'Internal transfer out',transferUnknownPeer:'Unknown account',transferNoMemo:'No memo'});
Object.assign(i18n['zh-CN'], {planType:'容量来源类型',planHint:'只连接已获授权调度的官方 API 账户或企业合同容量。',planPrepaid:'官方 API 预付余额',planBilling:'官方 API 后付费账户',planReserved:'企业合同 / 预留容量',planPartner:'供应商合作容量',capacityReference:'账单项目 / 合同标识',sharingScope:'调度范围',scopeWorkspace:'仅当前企业工作区',scopeContract:'跨组织（需供应商书面授权）',poolId:'独立容量池',sharedUsageLabel:'共享使用',sharedUsageTitle:'成员怎样用上这个独立容量池',goRouting:'去智能路由',sharedStepOne:'管理员授权工作区成员',sharedStepOneCopy:'成员不接触贡献者的 API Key，只获得模型和 ACU 使用权限。',sharedStepTwo:'请求匹配对应模型池',sharedStepTwoCopy:'MiMo、百炼、Claude 等池分别路由，不跨模型扣减。',sharedStepThree:'调用后写入消费账本',sharedStepThreeCopy:'服务端核验 token、项目、成员和供应商回执，再扣减对应池余额。',windowAlways:'按预算和限流实时调度',windowCustom:'自定义闲置窗口 · 本地时间',planMismatch:'请确认模型、供应商与容量来源属于同一授权主体。',crossScopeLocked:'当前容量只允许企业工作区内部调度；跨组织需供应商书面授权。',providerNoteMimo:'MiMo Token Plan 使用 tp- 专属 Key；按量 API 使用 sk- Key，两者不可混用。',providerNoteAlibaba:'阿里百炼 Token Plan 使用 sk-sp- 专属 Key；普通 API 使用 sk- / sk-ws- Key。'});
Object.assign(i18n.en, {planType:'Capacity source',planHint:'Connect only official API accounts or enterprise capacity authorized for orchestration.',planPrepaid:'Official API prepaid balance',planBilling:'Official API postpaid account',planReserved:'Enterprise contract / reserved capacity',planPartner:'Provider partner capacity',capacityReference:'Billing project / contract reference',sharingScope:'Routing scope',scopeWorkspace:'Current organization only',scopeContract:'Cross-organization (provider approval required)',poolId:'Isolated capacity pool',sharedUsageLabel:'Shared usage',sharedUsageTitle:'How members use this isolated pool',goRouting:'Open smart routing',sharedStepOne:'Admin authorizes workspace members',sharedStepOneCopy:'Members never see the contributor API key; they receive model and ACU permissions only.',sharedStepTwo:'Requests match the right model pool',sharedStepTwoCopy:'MiMo, Alibaba, Claude and other pools route separately without cross-model debits.',sharedStepThree:'Usage is written to the ledger',sharedStepThreeCopy:'The server verifies tokens, project, member and provider receipt before debiting that pool.',windowAlways:'Realtime scheduling by budget and rate limits',windowCustom:'Custom idle window · local time',planMismatch:'Confirm that the model, provider, and capacity source belong to the same authorized entity.',crossScopeLocked:'This capacity is limited to your organization. Cross-organization routing requires provider approval.',providerNoteMimo:'MiMo Token Plan uses tp- keys; pay-as-you-go API uses sk- keys. Do not mix them.',providerNoteAlibaba:'Alibaba Model Studio Token Plan uses dedicated sk-sp- keys; standard API uses sk- / sk-ws- keys.'});
Object.assign(i18n['zh-CN'], {preferredPool:'优先容量池',poolAuto:'自动选择最合适的池',matchedPool:'匹配容量池',poolCreditBalance:'该池可用积分',insufficientPoolCredits:'该模型容量池的 ACU 不足，请先让对应节点贡献已验证用量'});
Object.assign(i18n.en, {preferredPool:'Preferred capacity pool',poolAuto:'Automatically choose the best pool',matchedPool:'Matched capacity pool',poolCreditBalance:'Available credits in this pool',insufficientPoolCredits:'This model pool does not have enough ACU. Contribute verified usage from a matching node first.'});
Object.assign(i18n['zh-CN'], {accountOwnerType:'账户主体',ownerPersonal:'个人开发者',ownerOrganization:'企业 / 组织',planPersonalSubscription:'个人套餐',planAuthorizedSubscription:'供应商授权共享套餐',planTeamSubscription:'团队 Token Plan / 席位套餐',scopeNetwork:'平台公共清算池',scopePrivate:'仅本人设备',networkEligible:'可加入公共清算池',networkEligibleCopy:'别人调用时平台自动匹配节点，密钥永不对使用者显示，只对真实 token 结算 ACU。',personalPlanRestricted:'私人容量模式',personalPlanRestrictedCopy:'可登记和跟踪套餐；获得供应商共享授权后，切换为“供应商授权共享套餐”即可自动路由并结算 ACU。',personalApiHint:'个人按量 API 或预付余额可在授权范围内由平台自动调度。',personalSubscriptionHint:'当前为私人容量；如已获供应商共享授权，请选择“供应商授权共享套餐”。',authorizedSubscriptionHint:'授权验证后进入公共池；别人发起调用时平台会自动路由、核验 token 并结算 ACU。',authorizationReferenceRequired:'请填写至少 6 位的供应商授权或合同标识',restrictedPlanNotice:'已保存为私人容量；获得共享授权后可开启公共路由',nodePrivate:'仅本人节点',contributeTitle:'个人和团队，都能把闲置 API 容量换成未来调用权。',contributeCopy:'个人 API 和已授权容量在闲时自动承接真实请求，完成后核验 token 并结算 ACU。',sharedUsageTitle:'其他个人怎样用上你的闲置 API 容量',sharedStepOne:'个人节点授权公共调度',sharedStepOneCopy:'贡献者的 API Key 加密托管，其他用户只提交请求，无法看到密钥。'});
Object.assign(i18n.en, {accountOwnerType:'Account owner',ownerPersonal:'Individual developer',ownerOrganization:'Business / organization',planPersonalSubscription:'Personal Token Plan',planTeamSubscription:'Team Token Plan / seats',scopeNetwork:'Public clearing network',scopePrivate:'This user only',networkEligible:'Eligible for public clearing',networkEligibleCopy:'The node executes requests while the key stays local. Only verified tokens settle into ACU.',personalPlanRestricted:'Personal use only',personalPlanRestrictedCopy:'Provider rules prohibit multi-user or production proxy use for this personal plan, so it cannot mint public ACU.',personalApiHint:'Personal pay-as-you-go APIs and prepaid API balances can be node-routed within their authorized scope.',personalSubscriptionHint:'A personal Token Plan can be tracked and reminded, but is not publicly routed without provider authorization.',restrictedPlanNotice:'Private connector generated. This plan is not eligible for public clearing.',nodePrivate:'Private node',contributeTitle:'Individuals and teams can turn idle API capacity into future inference.',contributeCopy:'Personal APIs and authorized organization capacity serve real requests through a local node, then verified tokens settle into ACU.',sharedUsageTitle:'How other individuals use your idle API capacity',sharedStepOne:'Authorize public routing on a personal node',sharedStepOneCopy:'The contributor API key stays local. Other users submit requests but never see the key.'});
Object.assign(i18n['zh-TW'], {accountOwnerType:'帳戶主體',ownerPersonal:'個人開發者',ownerOrganization:'企業 / 組織',planPersonalSubscription:'個人套餐',planTeamSubscription:'團隊 Token Plan / 席位套餐',scopeNetwork:'平台公共清算池',scopePrivate:'僅本人裝置',networkEligible:'可加入公共清算池',networkEligibleCopy:'節點代為執行請求，金鑰不離開本機，僅對已驗證 token 結算 ACU。',personalPlanRestricted:'僅本人使用',personalPlanRestrictedCopy:'供應商規則禁止多人共用或生產代理，因此不產生公共 ACU。',personalApiHint:'個人按量 API 或預付餘額可在授權範圍內由本地節點執行。',personalSubscriptionHint:'個人 Token Plan 可登記與提醒，但未獲授權前不進入公共調度。',restrictedPlanNotice:'已產生僅本人連接器，不參與公共清算',nodePrivate:'僅本人節點',contributeTitle:'個人和團隊都能將閒置 API 容量轉為未來呼叫權。',contributeCopy:'個人 API 與授權組織容量由本地節點承接真實請求，核驗 token 後結算 ACU。',sharedUsageTitle:'其他個人如何使用你的閒置 API 容量',sharedStepOne:'個人節點授權公共調度',sharedStepOneCopy:'API Key 保留在本機，其他使用者只能提交請求。'});
Object.assign(i18n.ja, {accountOwnerType:'アカウント区分',ownerPersonal:'個人開発者',ownerOrganization:'企業 / 組織',planPersonalSubscription:'個人 Token Plan',planTeamSubscription:'チーム Token Plan / シート',scopeNetwork:'公開清算ネットワーク',scopePrivate:'本人のみ',networkEligible:'公開清算に参加可能',networkEligibleCopy:'キーはローカルに保持し、ノードがリクエストを実行。検証済み token のみ ACU 精算します。',personalPlanRestricted:'個人利用のみ',personalPlanRestrictedCopy:'プロバイダー規約が複数人利用や代理実行を禁止しているため、公開 ACU は発行しません。',personalApiHint:'個人の従量 API とプリペイド残高は、許可範囲内でローカルノードから実行できます。',personalSubscriptionHint:'個人 Token Plan は記録と通知のみ。許可なしで公開ルーティングは行いません。',restrictedPlanNotice:'個人用コネクターを生成しました',nodePrivate:'個人ノード',contributeTitle:'個人もチームも、余った API 容量を将来の推論に変換。',contributeCopy:'ローカルノードが実リクエストを処理し、検証済み token を ACU として精算します。',sharedUsageTitle:'他の個人が余った API 容量を使う仕組み',sharedStepOne:'個人ノードで公開ルーティングを許可',sharedStepOneCopy:'API Key はローカルに残り、他の利用者からは見えません。'});
Object.assign(i18n.ko, {accountOwnerType:'계정 유형',ownerPersonal:'개인 개발자',ownerOrganization:'기업 / 조직',planPersonalSubscription:'개인 Token Plan',planTeamSubscription:'팀 Token Plan / 좌석',scopeNetwork:'공개 청산 네트워크',scopePrivate:'본인만',networkEligible:'공개 청산 참여 가능',networkEligibleCopy:'키는 로컬에 남고 노드가 요청을 실행합니다. 검증된 token만 ACU로 정산합니다.',personalPlanRestricted:'개인 사용 전용',personalPlanRestrictedCopy:'공급자 규정이 다중 사용자 및 프록시 실행을 금지하므로 공개 ACU를 적립하지 않습니다.',personalApiHint:'개인 종량제 API와 선불 잔액은 허용 범위에서 로컬 노드로 실행할 수 있습니다.',personalSubscriptionHint:'개인 Token Plan은 기록과 알림만 제공하며 승인 없이 공개 라우팅하지 않습니다.',restrictedPlanNotice:'개인용 커넥터가 생성되었습니다',nodePrivate:'개인 노드',contributeTitle:'개인과 팀 모두 유휴 API 용량을 미래 추론으로 전환합니다.',contributeCopy:'로컬 노드가 실제 요청을 처리하고 검증된 token을 ACU로 정산합니다.',sharedUsageTitle:'다른 개인이 나의 유휴 API 용량을 사용하는 방법',sharedStepOne:'개인 노드의 공개 라우팅 허용',sharedStepOneCopy:'API Key는 로컬에 남아 다른 사용자에게 보이지 않습니다.'});
Object.assign(i18n.de, {accountOwnerType:'Kontoinhaber',ownerPersonal:'Einzelentwickler',ownerOrganization:'Unternehmen / Organisation',planPersonalSubscription:'Persönlicher Token Plan',planTeamSubscription:'Team Token Plan / Plätze',scopeNetwork:'Öffentliches Clearing-Netz',scopePrivate:'Nur dieser Nutzer',networkEligible:'Für öffentliches Clearing geeignet',networkEligibleCopy:'Der Schlüssel bleibt lokal; nur verifizierte Tokens werden als ACU abgerechnet.',personalPlanRestricted:'Nur persönliche Nutzung',personalPlanRestrictedCopy:'Anbieterregeln untersagen Mehrfachnutzung oder Proxy-Betrieb; daher entstehen keine öffentlichen ACU.',personalApiHint:'Persönliche nutzungsbasierte APIs und Guthaben können im erlaubten Umfang lokal ausgeführt werden.',personalSubscriptionHint:'Persönliche Token Plans werden nur erfasst und erinnert, nicht ohne Freigabe öffentlich geroutet.',restrictedPlanNotice:'Privater Connector erstellt; kein öffentliches Clearing',nodePrivate:'Privater Knoten',contributeTitle:'Einzelpersonen und Teams wandeln freie API-Kapazität in künftige Inferenz um.',contributeCopy:'Lokale Knoten bedienen echte Anfragen; verifizierte Tokens werden als ACU abgerechnet.',sharedUsageTitle:'So nutzen andere Ihre freie API-Kapazität',sharedStepOne:'Öffentliches Routing am persönlichen Knoten erlauben',sharedStepOneCopy:'Der API-Schlüssel bleibt lokal und ist für andere Nutzer nie sichtbar.'});
Object.assign(i18n.fr, {accountOwnerType:'Titulaire du compte',ownerPersonal:'Développeur individuel',ownerOrganization:'Entreprise / organisation',planPersonalSubscription:'Token Plan personnel',planTeamSubscription:'Token Plan équipe / sièges',scopeNetwork:'Réseau public de compensation',scopePrivate:'Utilisateur uniquement',networkEligible:'Admissible à la compensation publique',networkEligibleCopy:'La clé reste locale et seuls les tokens vérifiés sont réglés en ACU.',personalPlanRestricted:'Usage personnel uniquement',personalPlanRestrictedCopy:'Les règles fournisseur interdisent le partage ou le proxy; aucun ACU public ne peut être créé.',personalApiHint:'Les API personnelles à l’usage et soldes prépayés peuvent être exécutés localement dans leur périmètre autorisé.',personalSubscriptionHint:'Un Token Plan personnel est suivi et rappelé, sans routage public sans autorisation.',restrictedPlanNotice:'Connecteur privé créé; pas de compensation publique',nodePrivate:'Nœud privé',contributeTitle:'Individus et équipes transforment leur capacité API inutilisée en inférence future.',contributeCopy:'Le nœud local traite de vraies requêtes puis règle les tokens vérifiés en ACU.',sharedUsageTitle:'Comment d’autres utilisent votre capacité API inutilisée',sharedStepOne:'Autoriser le routage public du nœud personnel',sharedStepOneCopy:'La clé API reste locale et n’est jamais visible par les autres utilisateurs.'});
Object.assign(i18n.es, {accountOwnerType:'Titular de la cuenta',ownerPersonal:'Desarrollador individual',ownerOrganization:'Empresa / organización',planPersonalSubscription:'Token Plan personal',planTeamSubscription:'Token Plan de equipo / asientos',scopeNetwork:'Red pública de compensación',scopePrivate:'Solo este usuario',networkEligible:'Apto para compensación pública',networkEligibleCopy:'La clave permanece local y solo los tokens verificados se liquidan como ACU.',personalPlanRestricted:'Solo uso personal',personalPlanRestrictedCopy:'Las reglas del proveedor prohíben compartir o usar proxy; no genera ACU públicos.',personalApiHint:'Las API personales por uso y los saldos prepagados pueden ejecutarse localmente dentro de su alcance autorizado.',personalSubscriptionHint:'El Token Plan personal solo se registra y recuerda; no se enruta públicamente sin autorización.',restrictedPlanNotice:'Conector privado generado; sin compensación pública',nodePrivate:'Nodo privado',contributeTitle:'Personas y equipos convierten capacidad API inactiva en inferencia futura.',contributeCopy:'El nodo local atiende solicitudes reales y liquida tokens verificados como ACU.',sharedUsageTitle:'Cómo otros usan tu capacidad API inactiva',sharedStepOne:'Autorizar el enrutamiento público del nodo personal',sharedStepOneCopy:'La API Key permanece local y nunca es visible para otros usuarios.'});
Object.assign(i18n.pt, {accountOwnerType:'Titular da conta',ownerPersonal:'Desenvolvedor individual',ownerOrganization:'Empresa / organização',planPersonalSubscription:'Token Plan pessoal',planTeamSubscription:'Token Plan de equipe / assentos',scopeNetwork:'Rede pública de compensação',scopePrivate:'Somente este usuário',networkEligible:'Elegível para compensação pública',networkEligibleCopy:'A chave permanece local e apenas tokens verificados são liquidados em ACU.',personalPlanRestricted:'Somente uso pessoal',personalPlanRestrictedCopy:'As regras do provedor proíbem compartilhamento ou proxy; não gera ACU público.',personalApiHint:'APIs pessoais por uso e saldos pré-pagos podem ser executados localmente no escopo autorizado.',personalSubscriptionHint:'O Token Plan pessoal é apenas registrado e lembrado, sem roteamento público sem autorização.',restrictedPlanNotice:'Conector privado gerado; sem compensação pública',nodePrivate:'Nó privado',contributeTitle:'Pessoas e equipes transformam capacidade API ociosa em inferência futura.',contributeCopy:'O nó local atende solicitações reais e liquida tokens verificados em ACU.',sharedUsageTitle:'Como outras pessoas usam sua capacidade API ociosa',sharedStepOne:'Autorizar roteamento público no nó pessoal',sharedStepOneCopy:'A API Key permanece local e nunca fica visível a outros usuários.'});
Object.assign(i18n.it, {accountOwnerType:'Titolare account',ownerPersonal:'Sviluppatore individuale',ownerOrganization:'Azienda / organizzazione',planPersonalSubscription:'Token Plan personale',planTeamSubscription:'Token Plan team / posti',scopeNetwork:'Rete pubblica di compensazione',scopePrivate:'Solo questo utente',networkEligible:'Idoneo alla compensazione pubblica',networkEligibleCopy:'La chiave resta locale e solo i token verificati vengono liquidati in ACU.',personalPlanRestricted:'Solo uso personale',personalPlanRestrictedCopy:'Le regole del provider vietano condivisione o proxy; non genera ACU pubblici.',personalApiHint:'API personali a consumo e saldi prepagati possono essere eseguiti localmente entro l’ambito autorizzato.',personalSubscriptionHint:'Il Token Plan personale viene solo registrato e ricordato, senza routing pubblico non autorizzato.',restrictedPlanNotice:'Connettore privato creato; nessuna compensazione pubblica',nodePrivate:'Nodo privato',contributeTitle:'Persone e team trasformano capacità API inutilizzata in inferenza futura.',contributeCopy:'Il nodo locale serve richieste reali e liquida i token verificati in ACU.',sharedUsageTitle:'Come altri usano la tua capacità API inutilizzata',sharedStepOne:'Autorizza il routing pubblico del nodo personale',sharedStepOneCopy:'La API Key resta locale e non è mai visibile agli altri utenti.'});
Object.assign(i18n['zh-CN'], {capacityReference:'账单项目 / 授权或合同标识'});
Object.assign(i18n['zh-CN'], {sharingMode:'调度模式',sharingExclusive:'路由通道（模型套餐选择这个）',sharingShared:'公共并发池'});
Object.assign(i18n.en, {sharingMode:'Scheduling mode',sharingExclusive:'Routing channel (choose for model plans)',sharingShared:'Shared concurrent pool'});
Object.assign(i18n.en, {planAuthorizedSubscription:'Provider-authorized shared plan',authorizedSubscriptionHint:'After authorization verification, this capacity enters the public pool. Calls are routed automatically and verified token usage settles into ACU.',authorizationReferenceRequired:'Enter a provider authorization or contract reference of at least 6 characters.',capacityReference:'Billing project / authorization or contract reference'});
Object.assign(i18n['zh-TW'], {planAuthorizedSubscription:'供應商授權共享套餐',authorizedSubscriptionHint:'授權驗證後進入公共池；平台會自動路由並按真實 token 結算 ACU。',authorizationReferenceRequired:'請填寫至少 6 位的供應商授權或合約標識。'});
Object.assign(i18n.ja, {planAuthorizedSubscription:'プロバイダー認可共有プラン',authorizedSubscriptionHint:'認可確認後に公開プールへ参加し、自動ルーティングと実 token の ACU 精算を行います。',authorizationReferenceRequired:'6文字以上の認可・契約番号を入力してください。'});
Object.assign(i18n.ko, {planAuthorizedSubscription:'공급자 승인 공유 요금제',authorizedSubscriptionHint:'승인 확인 후 공개 풀에 참여하며 실제 token 사용량을 ACU로 자동 정산합니다.',authorizationReferenceRequired:'6자 이상의 공급자 승인 또는 계약 번호를 입력하세요.'});
Object.assign(i18n.de, {planAuthorizedSubscription:'Vom Anbieter autorisierter Shared-Tarif',authorizedSubscriptionHint:'Nach Autorisierungsprüfung erfolgt automatisches Routing und ACU-Abrechnung echter Tokens.',authorizationReferenceRequired:'Anbieterfreigabe oder Vertragsreferenz mit mindestens 6 Zeichen eingeben.'});
Object.assign(i18n.fr, {planAuthorizedSubscription:'Forfait partagé autorisé par le fournisseur',authorizedSubscriptionHint:'Après vérification, le routage est automatique et les tokens réels sont réglés en ACU.',authorizationReferenceRequired:'Saisissez une autorisation ou référence de contrat d’au moins 6 caractères.'});
Object.assign(i18n.es, {planAuthorizedSubscription:'Plan compartido autorizado por el proveedor',authorizedSubscriptionHint:'Tras verificar la autorización, el enrutamiento es automático y los tokens reales se liquidan en ACU.',authorizationReferenceRequired:'Introduce una autorización o referencia contractual de al menos 6 caracteres.'});
Object.assign(i18n.pt, {planAuthorizedSubscription:'Plano compartilhado autorizado pelo provedor',authorizedSubscriptionHint:'Após a verificação, o roteamento é automático e tokens reais são liquidados em ACU.',authorizationReferenceRequired:'Insira uma autorização ou referência contratual com pelo menos 6 caracteres.'});
Object.assign(i18n.it, {planAuthorizedSubscription:'Piano condiviso autorizzato dal provider',authorizedSubscriptionHint:'Dopo la verifica, il routing è automatico e i token reali vengono liquidati in ACU.',authorizationReferenceRequired:'Inserisci un’autorizzazione o riferimento contrattuale di almeno 6 caratteri.'});

Object.assign(i18n['zh-CN'], {realService:'真实清算服务',requestPrompt:'请求内容',requestPromptPlaceholder:'输入要交给模型的真实请求',refreshLedger:'刷新真实账本',waitingRealReceipt:'节点完成真实 API 请求后，服务端回执才会入账。',serverAccountNote:'账户使用 HTTPS 服务端会话；密码不会保存在浏览器本地。',loginRequired:'请先登录',requestQueued:'真实请求已入队，正在等待匹配节点',requestSucceeded:'请求已完成并写入账本',requestFailed:'请求执行失败',promptRequired:'请先输入请求内容',connectorFailed:'节点创建失败'});
Object.assign(i18n.en, {realService:'Live clearing service',requestPrompt:'Request content',requestPromptPlaceholder:'Enter the real request to send to the model',refreshLedger:'Refresh live ledger',waitingRealReceipt:'Only a server-verified receipt from a completed API request is credited.',serverAccountNote:'Accounts use secure HTTPS server sessions; passwords are not stored in browser storage.',loginRequired:'Log in first',requestQueued:'Live request queued and waiting for a matching node',requestSucceeded:'Request completed and recorded in the ledger',requestFailed:'Request failed',promptRequired:'Enter request content first',connectorFailed:'Could not create node'});
Object.assign(i18n['zh-CN'], {providerApiKey:'供应商 API Key',providerApiKeyPlaceholder:'仅通过 HTTPS 提交，加密后不再回显',scheduleStart:'开始共享',scheduleEnd:'结束共享',hostCredential:'加密托管并开始调度',encryptedKeyNote:'API Key 仅在调用瞬间解密；数据库只保存 AES-GCM 密文，页面永不回显。',hostedScheduler:'平台自动调度',vaultStatus:'密钥保险库状态',notHosted:'尚未托管 API 容量',pauseContribution:'暂停贡献',resumeContribution:'恢复贡献',nodePaused:'贡献已暂停',credentialHosted:'API Key 已加密托管',consumerApiLabel:'使用者 API',consumerApiTitle:'生成你自己的 API，调用共享容量。',generateAccessKey:'生成 API Key',consumerApiCopy:'兼容 OpenAI Chat Completions。密钥只显示一次，请立即复制保存。',accessKeyCreated:'API Key 已生成，请立即保存',accessKeyCopied:'API Key 已复制',activeKey:'使用中',revokeAccessKey:'撤销',revokedKey:'已撤销',hostKeyRequired:'请输入供应商 API Key',scheduleSaved:'调度时间和每日上限已生效'});
Object.assign(i18n.en, {providerApiKey:'Provider API Key',providerApiKeyPlaceholder:'Submitted only over HTTPS and never shown again after encryption',scheduleStart:'Sharing starts',scheduleEnd:'Sharing ends',hostCredential:'Encrypt, host and start routing',encryptedKeyNote:'The API Key is decrypted only for a provider call. The database stores AES-GCM ciphertext and the page never reveals it.',hostedScheduler:'Platform scheduler',vaultStatus:'Key vault status',notHosted:'No hosted API capacity yet',pauseContribution:'Pause contribution',resumeContribution:'Resume contribution',nodePaused:'Contribution paused',credentialHosted:'API Key encrypted and hosted',consumerApiLabel:'Consumer API',consumerApiTitle:'Generate your own API to call shared capacity.',generateAccessKey:'Generate API Key',consumerApiCopy:'OpenAI Chat Completions compatible. The secret is shown once; copy it now.',accessKeyCreated:'API Key created. Save it now.',accessKeyCopied:'API Key copied',activeKey:'Active',revokeAccessKey:'Revoke',revokedKey:'Revoked',hostKeyRequired:'Enter your provider API Key',scheduleSaved:'Schedule and daily cap are active'});
Object.assign(i18n['zh-CN'], {networkEligibleCopy:'API Key 加密托管后由平台按时段代执行，只对真实 token 结算 ACU。',contributeTitle:'托管你的闲置 API 容量，平台自动调度。',contributeCopy:'选择空闲时段和每日上限，需要时一键暂停。每次真实请求完成后才结算。',flowLocalKey:'密文进入保险库',flowLocalKeyCopy:'API Key 经 HTTPS 提交后使用 AES-GCM 加密。',sharedStepOne:'贡献者设定时段与上限',sharedStepOneCopy:'使用者永远看不到供应商 API Key，贡献者可随时暂停。'});
Object.assign(i18n.en, {networkEligibleCopy:'The encrypted API Key is used by the platform only in the chosen window; only real token usage settles into ACU.',contributeTitle:'Host idle API capacity and let the platform schedule it.',contributeCopy:'Choose an idle window and daily cap, and pause at any time. Settlement happens only after a real request completes.',flowLocalKey:'Ciphertext enters the vault',flowLocalKeyCopy:'The API Key is submitted over HTTPS and encrypted with AES-GCM.',sharedStepOne:'Contributor sets the window and cap',sharedStepOneCopy:'Consumers never see the provider API Key, and the contributor can pause at any time.'});
Object.assign(i18n['zh-CN'], {demoSchedule:'真实时段策略',timeShiftCopy:'平台仅在贡献者设定的本地时段和每日上限内分配请求；贡献者可随时手动暂停。',poolModelHint:'model 填页面显示的完整容量池 ID，严格按池结算。'});
Object.assign(i18n.en, {demoSchedule:'Live schedule policy',timeShiftCopy:'Requests are assigned only inside the contributor’s local schedule and daily cap. The contributor can pause manually at any time.',poolModelHint:'Use the full capacity-pool ID as model so settlement can never cross pools.'});
Object.assign(i18n['zh-TW'], {providerApiKey:'供應商 API Key',providerApiKeyPlaceholder:'僅透過 HTTPS 提交，加密後不再顯示',scheduleStart:'開始共享',scheduleEnd:'結束共享',hostCredential:'加密託管並開始調度',encryptedKeyNote:'API Key 僅在供應商呼叫時解密；資料庫只保存 AES-GCM 密文，頁面不會再次顯示。',hostedScheduler:'平台自動調度',vaultStatus:'金鑰保險庫狀態',notHosted:'尚未託管 API 容量',pauseContribution:'暫停貢獻',resumeContribution:'恢復貢獻',nodePaused:'貢獻已暫停',credentialHosted:'API Key 已加密託管',consumerApiLabel:'使用者 API',consumerApiTitle:'產生自己的 API，呼叫共享容量。',generateAccessKey:'產生 API Key',consumerApiCopy:'相容 OpenAI Chat Completions。密鑰只顯示一次，請立即保存。',accessKeyCreated:'API Key 已產生，請立即保存',accessKeyCopied:'API Key 已複製',activeKey:'使用中',revokeAccessKey:'撤銷',revokedKey:'已撤銷',hostKeyRequired:'請輸入供應商 API Key',scheduleSaved:'調度時間與每日上限已生效',networkEligibleCopy:'API Key 加密託管後由平台在指定時段代執行，只對真實 token 結算 ACU。',contributeTitle:'託管閒置 API 容量，由平台自動調度。',contributeCopy:'選擇空閒時段與每日上限，需要時可立即暫停；只有真實請求完成後才結算。',flowLocalKey:'密文進入保險庫',flowLocalKeyCopy:'API Key 經 HTTPS 提交後使用 AES-GCM 加密。',sharedStepOne:'貢獻者設定時段與上限',sharedStepOneCopy:'使用者看不到供應商 API Key，貢獻者可隨時暫停。',demoSchedule:'即時時段策略',timeShiftCopy:'平台只在貢獻者設定的本地時段與每日上限內分配請求；貢獻者可隨時手動暫停。',poolModelHint:'model 請填完整容量池 ID，嚴格按池結算。'});
Object.assign(i18n.ja, {providerApiKey:'プロバイダー API Key',providerApiKeyPlaceholder:'HTTPS で送信し、暗号化後は再表示しません',scheduleStart:'共有開始',scheduleEnd:'共有終了',hostCredential:'暗号化してホストを開始',encryptedKeyNote:'API Key はプロバイダー呼び出し時だけ復号され、DB には AES-GCM 暗号文のみ保存されます。',hostedScheduler:'プラットフォーム自動配信',vaultStatus:'キーボールト状態',notHosted:'ホスト済み容量なし',pauseContribution:'提供を一時停止',resumeContribution:'提供を再開',nodePaused:'提供は一時停止中',credentialHosted:'API Key を暗号化して保管しました',consumerApiLabel:'利用者 API',consumerApiTitle:'自分の API で共有容量を呼び出す。',generateAccessKey:'API Key を生成',consumerApiCopy:'OpenAI Chat Completions 互換。秘密鍵は一度だけ表示されます。',accessKeyCreated:'API Key を生成しました。今すぐ保存してください',accessKeyCopied:'API Key をコピーしました',activeKey:'有効',revokeAccessKey:'無効化',revokedKey:'無効化済み',hostKeyRequired:'プロバイダー API Key を入力してください',scheduleSaved:'時間帯と一日上限を保存しました',networkEligibleCopy:'暗号化された API Key は指定時間帯だけ使用され、実 token のみ ACU に精算されます。',contributeTitle:'空き API 容量をホストし、自動で配信。',contributeCopy:'空き時間帯と一日上限を設定し、いつでも停止できます。精算は実リクエスト完了後のみです。',flowLocalKey:'暗号文を保管庫へ',flowLocalKeyCopy:'API Key は HTTPS 送信後に AES-GCM で暗号化されます。',sharedStepOne:'提供者が時間帯と上限を設定',sharedStepOneCopy:'利用者にはプロバイダー API Key が見えず、提供者はいつでも停止できます。',demoSchedule:'実稼働スケジュール',timeShiftCopy:'設定された現地時間帯と一日上限内だけでリクエストを割り当てます。',poolModelHint:'model には完全な容量プール ID を指定します。'});
Object.assign(i18n.ko, {providerApiKey:'공급자 API Key',providerApiKeyPlaceholder:'HTTPS로 제출하며 암호화 후 다시 표시하지 않음',scheduleStart:'공유 시작',scheduleEnd:'공유 종료',hostCredential:'암호화 호스팅 및 라우팅 시작',encryptedKeyNote:'API Key는 공급자 호출 시에만 복호화되며 DB에는 AES-GCM 암호문만 저장됩니다.',hostedScheduler:'플랫폼 자동 스케줄러',vaultStatus:'키 금고 상태',notHosted:'호스팅된 API 용량 없음',pauseContribution:'기여 일시 중지',resumeContribution:'기여 재개',nodePaused:'기여 일시 중지됨',credentialHosted:'API Key 암호화 호스팅 완료',consumerApiLabel:'사용자 API',consumerApiTitle:'내 API로 공유 용량을 호출하세요.',generateAccessKey:'API Key 생성',consumerApiCopy:'OpenAI Chat Completions 호환. 비밀 키는 한 번만 표시됩니다.',accessKeyCreated:'API Key가 생성되었습니다. 지금 저장하세요',accessKeyCopied:'API Key 복사됨',activeKey:'활성',revokeAccessKey:'취소',revokedKey:'취소됨',hostKeyRequired:'공급자 API Key를 입력하세요',scheduleSaved:'시간대와 일일 한도가 적용되었습니다',networkEligibleCopy:'암호화된 API Key는 지정 시간대에만 사용되며 실제 token만 ACU로 정산됩니다.',contributeTitle:'유휴 API 용량을 호스팅하고 자동으로 배정하세요.',contributeCopy:'유휴 시간대와 일일 한도를 정하고 언제든 중지할 수 있습니다. 실제 요청 완료 후에만 정산합니다.',flowLocalKey:'암호문을 금고에 저장',flowLocalKeyCopy:'API Key는 HTTPS 제출 후 AES-GCM으로 암호화됩니다.',sharedStepOne:'기여자가 시간대와 한도 설정',sharedStepOneCopy:'사용자는 공급자 API Key를 볼 수 없으며 기여자는 언제든 중지할 수 있습니다.',demoSchedule:'실시간 스케줄 정책',timeShiftCopy:'설정한 현지 시간대와 일일 한도 내에서만 요청을 배정합니다.',poolModelHint:'model에는 전체 용량 풀 ID를 입력하세요.'});
Object.assign(i18n.de, {providerApiKey:'Anbieter-API-Key',providerApiKeyPlaceholder:'Nur über HTTPS übertragen und nach Verschlüsselung nie wieder angezeigt',scheduleStart:'Freigabe beginnt',scheduleEnd:'Freigabe endet',hostCredential:'Verschlüsseln, hosten und Routing starten',encryptedKeyNote:'Der API-Key wird nur für Anbieteraufrufe entschlüsselt; die Datenbank speichert nur AES-GCM-Chiffretext.',hostedScheduler:'Automatische Plattformsteuerung',vaultStatus:'Schlüsseltresor-Status',notHosted:'Noch keine API-Kapazität gehostet',pauseContribution:'Beitrag pausieren',resumeContribution:'Beitrag fortsetzen',nodePaused:'Beitrag pausiert',credentialHosted:'API-Key verschlüsselt gehostet',consumerApiLabel:'Nutzer-API',consumerApiTitle:'Eigene API für gemeinsame Kapazität erzeugen.',generateAccessKey:'API-Key erzeugen',consumerApiCopy:'Kompatibel mit OpenAI Chat Completions. Das Geheimnis wird nur einmal angezeigt.',accessKeyCreated:'API-Key erstellt. Jetzt speichern',accessKeyCopied:'API-Key kopiert',activeKey:'Aktiv',revokeAccessKey:'Widerrufen',revokedKey:'Widerrufen',hostKeyRequired:'Anbieter-API-Key eingeben',scheduleSaved:'Zeitplan und Tageslimit sind aktiv',networkEligibleCopy:'Der verschlüsselte API-Key wird nur im gewählten Zeitfenster genutzt; nur echte Tokens werden als ACU verbucht.',contributeTitle:'Freie API-Kapazität hosten und automatisch verteilen.',contributeCopy:'Leerlaufzeit und Tageslimit wählen und jederzeit pausieren. Abrechnung erst nach einer echten Anfrage.',flowLocalKey:'Chiffretext in den Tresor',flowLocalKeyCopy:'Der API-Key wird über HTTPS übertragen und mit AES-GCM verschlüsselt.',sharedStepOne:'Anbieter legt Zeitfenster und Limit fest',sharedStepOneCopy:'Nutzer sehen den Anbieter-Key nie; der Beitrag kann jederzeit pausiert werden.',demoSchedule:'Aktive Zeitplanregel',timeShiftCopy:'Anfragen werden nur im lokalen Zeitfenster und Tageslimit zugeteilt.',poolModelHint:'Als model die vollständige Kapazitätspool-ID verwenden.'});
Object.assign(i18n.fr, {providerApiKey:'Clé API fournisseur',providerApiKeyPlaceholder:'Envoyée uniquement via HTTPS et jamais réaffichée après chiffrement',scheduleStart:'Début du partage',scheduleEnd:'Fin du partage',hostCredential:'Chiffrer, héberger et démarrer',encryptedKeyNote:'La clé API est déchiffrée uniquement lors d’un appel fournisseur ; la base ne conserve que le chiffré AES-GCM.',hostedScheduler:'Planificateur de la plateforme',vaultStatus:'État du coffre de clés',notHosted:'Aucune capacité API hébergée',pauseContribution:'Suspendre la contribution',resumeContribution:'Reprendre la contribution',nodePaused:'Contribution suspendue',credentialHosted:'Clé API chiffrée et hébergée',consumerApiLabel:'API utilisateur',consumerApiTitle:'Générez votre API pour appeler la capacité partagée.',generateAccessKey:'Générer une clé API',consumerApiCopy:'Compatible OpenAI Chat Completions. Le secret n’est affiché qu’une fois.',accessKeyCreated:'Clé API créée. Enregistrez-la maintenant',accessKeyCopied:'Clé API copiée',activeKey:'Active',revokeAccessKey:'Révoquer',revokedKey:'Révoquée',hostKeyRequired:'Saisissez la clé API fournisseur',scheduleSaved:'La plage et la limite quotidienne sont actives',networkEligibleCopy:'La clé chiffrée est utilisée uniquement dans la plage choisie ; seuls les tokens réels sont réglés en ACU.',contributeTitle:'Hébergez votre capacité API inactive et laissez la plateforme la planifier.',contributeCopy:'Choisissez une plage inactive et une limite quotidienne, avec suspension à tout moment. Règlement après requête réelle.',flowLocalKey:'Chiffré dans le coffre',flowLocalKeyCopy:'La clé API est envoyée via HTTPS puis chiffrée en AES-GCM.',sharedStepOne:'Le contributeur fixe plage et limite',sharedStepOneCopy:'Les utilisateurs ne voient jamais la clé fournisseur ; le contributeur peut suspendre à tout moment.',demoSchedule:'Règle horaire active',timeShiftCopy:'Les requêtes ne sont attribuées que dans la plage locale et la limite quotidienne choisies.',poolModelHint:'Utilisez l’ID complet du pool comme model.'});
Object.assign(i18n.es, {providerApiKey:'API Key del proveedor',providerApiKeyPlaceholder:'Se envía solo por HTTPS y no vuelve a mostrarse tras cifrarse',scheduleStart:'Inicio del uso compartido',scheduleEnd:'Fin del uso compartido',hostCredential:'Cifrar, alojar e iniciar',encryptedKeyNote:'La API Key solo se descifra al llamar al proveedor; la base guarda únicamente texto cifrado AES-GCM.',hostedScheduler:'Programador de la plataforma',vaultStatus:'Estado de la bóveda',notHosted:'Aún no hay capacidad API alojada',pauseContribution:'Pausar contribución',resumeContribution:'Reanudar contribución',nodePaused:'Contribución pausada',credentialHosted:'API Key cifrada y alojada',consumerApiLabel:'API de usuario',consumerApiTitle:'Genera tu API para usar capacidad compartida.',generateAccessKey:'Generar API Key',consumerApiCopy:'Compatible con OpenAI Chat Completions. El secreto se muestra una sola vez.',accessKeyCreated:'API Key creada. Guárdala ahora',accessKeyCopied:'API Key copiada',activeKey:'Activa',revokeAccessKey:'Revocar',revokedKey:'Revocada',hostKeyRequired:'Introduce la API Key del proveedor',scheduleSaved:'El horario y el límite diario están activos',networkEligibleCopy:'La clave cifrada solo se usa en el horario elegido; solo tokens reales se liquidan como ACU.',contributeTitle:'Aloja capacidad API inactiva y deja que la plataforma la programe.',contributeCopy:'Elige horario y límite diario, y pausa cuando quieras. Solo se liquida tras una solicitud real.',flowLocalKey:'Cifrado en la bóveda',flowLocalKeyCopy:'La API Key se envía por HTTPS y se cifra con AES-GCM.',sharedStepOne:'El contribuidor fija horario y límite',sharedStepOneCopy:'Los usuarios nunca ven la clave del proveedor y el contribuidor puede pausar.',demoSchedule:'Política horaria activa',timeShiftCopy:'Las solicitudes solo se asignan dentro del horario local y límite diario elegidos.',poolModelHint:'Usa el ID completo del pool como model.'});
Object.assign(i18n.pt, {providerApiKey:'API Key do provedor',providerApiKeyPlaceholder:'Enviada apenas por HTTPS e nunca exibida após criptografia',scheduleStart:'Início do compartilhamento',scheduleEnd:'Fim do compartilhamento',hostCredential:'Criptografar, hospedar e iniciar',encryptedKeyNote:'A API Key só é descriptografada na chamada ao provedor; o banco guarda apenas texto AES-GCM cifrado.',hostedScheduler:'Agendador da plataforma',vaultStatus:'Estado do cofre de chaves',notHosted:'Nenhuma capacidade API hospedada',pauseContribution:'Pausar contribuição',resumeContribution:'Retomar contribuição',nodePaused:'Contribuição pausada',credentialHosted:'API Key criptografada e hospedada',consumerApiLabel:'API do usuário',consumerApiTitle:'Gere sua API para usar a capacidade compartilhada.',generateAccessKey:'Gerar API Key',consumerApiCopy:'Compatível com OpenAI Chat Completions. O segredo aparece uma única vez.',accessKeyCreated:'API Key criada. Salve agora',accessKeyCopied:'API Key copiada',activeKey:'Ativa',revokeAccessKey:'Revogar',revokedKey:'Revogada',hostKeyRequired:'Digite a API Key do provedor',scheduleSaved:'Horário e limite diário ativos',networkEligibleCopy:'A chave cifrada só é usada no horário escolhido; apenas tokens reais são liquidados em ACU.',contributeTitle:'Hospede capacidade API ociosa e deixe a plataforma agendar.',contributeCopy:'Escolha horário e limite diário e pause quando quiser. Liquidação só após solicitação real.',flowLocalKey:'Texto cifrado no cofre',flowLocalKeyCopy:'A API Key é enviada por HTTPS e criptografada com AES-GCM.',sharedStepOne:'Contribuidor define horário e limite',sharedStepOneCopy:'Usuários nunca veem a chave do provedor; o contribuidor pode pausar.',demoSchedule:'Política de horário ativa',timeShiftCopy:'Solicitações só são atribuídas no horário local e limite diário escolhidos.',poolModelHint:'Use o ID completo do pool como model.'});
Object.assign(i18n.it, {providerApiKey:'API Key del provider',providerApiKeyPlaceholder:'Inviata solo tramite HTTPS e mai più mostrata dopo la cifratura',scheduleStart:'Inizio condivisione',scheduleEnd:'Fine condivisione',hostCredential:'Cifra, ospita e avvia',encryptedKeyNote:'La API Key viene decifrata solo durante la chiamata al provider; il database conserva solo testo AES-GCM cifrato.',hostedScheduler:'Pianificazione piattaforma',vaultStatus:'Stato cassaforte chiavi',notHosted:'Nessuna capacità API ospitata',pauseContribution:'Sospendi contributo',resumeContribution:'Riprendi contributo',nodePaused:'Contributo sospeso',credentialHosted:'API Key cifrata e ospitata',consumerApiLabel:'API utente',consumerApiTitle:'Genera la tua API per usare capacità condivisa.',generateAccessKey:'Genera API Key',consumerApiCopy:'Compatibile con OpenAI Chat Completions. Il segreto viene mostrato una sola volta.',accessKeyCreated:'API Key creata. Salvala ora',accessKeyCopied:'API Key copiata',activeKey:'Attiva',revokeAccessKey:'Revoca',revokedKey:'Revocata',hostKeyRequired:'Inserisci la API Key del provider',scheduleSaved:'Finestra e limite giornaliero attivi',networkEligibleCopy:'La chiave cifrata è usata solo nella finestra scelta; solo token reali vengono liquidati in ACU.',contributeTitle:'Ospita capacità API inutilizzata e lascia che la piattaforma la pianifichi.',contributeCopy:'Scegli finestra e limite giornaliero e sospendi quando vuoi. Liquidazione solo dopo richieste reali.',flowLocalKey:'Testo cifrato in cassaforte',flowLocalKeyCopy:'La API Key viene inviata via HTTPS e cifrata con AES-GCM.',sharedStepOne:'Il contributore imposta finestra e limite',sharedStepOneCopy:'Gli utenti non vedono mai la chiave del provider; il contributore può sospendere.',demoSchedule:'Regola oraria attiva',timeShiftCopy:'Le richieste vengono assegnate solo nella finestra locale e nel limite giornaliero scelti.',poolModelHint:'Usa l’ID completo del pool come model.'});
Object.assign(i18n['zh-CN'], {contributorTimezone:'贡献者时区',timezoneAuto:'跟随当前设备',timezoneCurrent:'当前本地时间'});
Object.assign(i18n['zh-TW'], {contributorTimezone:'貢獻者時區',timezoneAuto:'跟隨目前裝置',timezoneCurrent:'目前當地時間'});
Object.assign(i18n.en, {contributorTimezone:'Contributor time zone',timezoneAuto:'Follow this device',timezoneCurrent:'Current local time'});
Object.assign(i18n.ja, {contributorTimezone:'提供者のタイムゾーン',timezoneAuto:'このデバイスに従う',timezoneCurrent:'現在の現地時刻'});
Object.assign(i18n.ko, {contributorTimezone:'기여자 시간대',timezoneAuto:'현재 기기 따르기',timezoneCurrent:'현지 시간'});
Object.assign(i18n.de, {contributorTimezone:'Zeitzone des Anbieters',timezoneAuto:'Diesem Gerät folgen',timezoneCurrent:'Aktuelle Ortszeit'});
Object.assign(i18n.fr, {contributorTimezone:'Fuseau du contributeur',timezoneAuto:'Suivre cet appareil',timezoneCurrent:'Heure locale actuelle'});
Object.assign(i18n.es, {contributorTimezone:'Zona horaria del contribuidor',timezoneAuto:'Seguir este dispositivo',timezoneCurrent:'Hora local actual'});
Object.assign(i18n.pt, {contributorTimezone:'Fuso do contribuidor',timezoneAuto:'Seguir este dispositivo',timezoneCurrent:'Hora local atual'});
Object.assign(i18n.it, {contributorTimezone:'Fuso del contributore',timezoneAuto:'Segui questo dispositivo',timezoneCurrent:'Ora locale attuale'});
Object.assign(i18n['zh-TW'], {authRegistered:'註冊成功',signupGiftType:'歷史試用贈送'});
Object.assign(i18n.ja, {authRegistered:'登録が完了しました',signupGiftType:'過去のトライアル付与'});
Object.assign(i18n.ko, {authRegistered:'가입이 완료되었습니다',signupGiftType:'과거 체험 지급'});
Object.assign(i18n.de, {authRegistered:'Konto erstellt',signupGiftType:'Historisches Testguthaben'});
Object.assign(i18n.fr, {authRegistered:'Compte créé',signupGiftType:'Crédit d’essai historique'});
Object.assign(i18n.es, {authRegistered:'Cuenta creada',signupGiftType:'Crédito de prueba histórico'});
Object.assign(i18n.pt, {authRegistered:'Conta criada',signupGiftType:'Crédito de teste histórico'});
Object.assign(i18n.it, {authRegistered:'Account creato',signupGiftType:'Credito di prova storico'});
Object.assign(i18n['zh-CN'], {reserveAuditLabel:'实时储备审计',reserveHealthTitle:'ACU 偿付健康',reserveHealthCopy:'按供应商 / 模型 / 套餐独立计算。当前覆盖率基于活跃节点配置上限与已结算真实用量，尚未完成供应商账单对账。',outstandingAcu:'未兑付 ACU',redeemableAcu:'当前可兑付 ACU',verifiedEarnedAcu:'已验证贡献入账',promotionalIssuedAcu:'累计试用赠送',coverageRatio:'逐池覆盖率',activeReserve:'活跃储备',acuLiability:'ACU 负债',acuClosedLoop:'⚠ ACU 可站内转账，但不可提现、不可转售、不可公开交易，不是虚拟货币。',noReserveData:'暂无容量或 ACU 账本数据'});
Object.assign(i18n['zh-TW'], {reserveAuditLabel:'即時儲備審計',reserveHealthTitle:'ACU 償付狀態',reserveHealthCopy:'依供應商 / 模型 / 套餐獨立計算，僅以當前活躍節點的真實餘額為儲備。',outstandingAcu:'未償付 ACU',redeemableAcu:'當前可償付 ACU',verifiedEarnedAcu:'已驗證貢獻入帳',promotionalIssuedAcu:'累計試用贈送',coverageRatio:'逐池覆蓋率',activeReserve:'活躍儲備',acuLiability:'ACU 負債',acuClosedLoop:'⚠ ACU 可站內轉帳，但不可提現、不可轉售、不可公開交易，不是虛擬貨幣。',noReserveData:'暫無容量或 ACU 帳本資料'});
Object.assign(i18n.en, {reserveAuditLabel:'LIVE RESERVE AUDIT',reserveHealthTitle:'ACU fulfillment health',reserveHealthCopy:'Calculated separately by provider, model, and plan. Current coverage uses active-node configured caps and settled real usage; provider billing reconciliation is not yet connected.',outstandingAcu:'Outstanding ACU',redeemableAcu:'Redeemable ACU now',verifiedEarnedAcu:'Verified contribution issued',promotionalIssuedAcu:'Cumulative trial grants',coverageRatio:'Pool coverage',activeReserve:'Active reserve',acuLiability:'ACU liability',acuClosedLoop:'⚠ ACU supports internal transfers only; it cannot be cashed out, resold, or publicly traded, and is not virtual currency.',noReserveData:'No capacity or ACU ledger data yet'});
Object.assign(i18n.ja, {reserveAuditLabel:'リアルタイム備蓄監査',reserveHealthTitle:'ACU 履行状態',reserveHealthCopy:'プロバイダー / モデル / プランごとに独立計算し、稼働中ノードの実残容量のみを備蓄とします。',outstandingAcu:'未履行 ACU',redeemableAcu:'現在履行可能な ACU',verifiedEarnedAcu:'検証済み提供',promotionalIssuedAcu:'累計トライアル付与',coverageRatio:'プールカバー率',activeReserve:'稼働備蓄',acuLiability:'ACU 負債',acuClosedLoop:'⚠ ACU はプール別の譲渡・現金化不可モデル利用権で、暗号資産ではありません。',noReserveData:'容量または ACU 台帳データはまだありません'});
Object.assign(i18n.ko, {reserveAuditLabel:'실시간 준비금 감사',reserveHealthTitle:'ACU 이행 상태',reserveHealthCopy:'공급자 / 모델 / 플랜별로 계산하며 활성 노드의 실제 잔여 용량만 준비금으로 계산합니다.',outstandingAcu:'미이행 ACU',redeemableAcu:'현재 이행 가능 ACU',verifiedEarnedAcu:'검증 기여 발행',promotionalIssuedAcu:'누적 체험 지급',coverageRatio:'풀 커버리지',activeReserve:'활성 준비금',acuLiability:'ACU 부채',acuClosedLoop:'⚠ ACU는 풀별 양도·현금화 불가 모델 이용권이며 가상화폐가 아닙니다.',noReserveData:'용량 또는 ACU 원장 데이터가 없습니다'});
Object.assign(i18n.de, {reserveAuditLabel:'LIVE-RESERVEPRÜFUNG',reserveHealthTitle:'ACU-Erfüllungsstatus',reserveHealthCopy:'Getrennt nach Anbieter, Modell und Tarif. Nur reale Restkapazität aktiver Knoten gilt als einlösbare Reserve.',outstandingAcu:'Offene ACU',redeemableAcu:'Jetzt einlösbare ACU',verifiedEarnedAcu:'Verifiziert ausgegeben',promotionalIssuedAcu:'Testguthaben gesamt',coverageRatio:'Pool-Deckung',activeReserve:'Aktive Reserve',acuLiability:'ACU-Verpflichtung',acuClosedLoop:'⚠ ACU ist ein poolspezifisches, nicht übertragbares und nicht auszahlbares Modellnutzungsrecht, keine virtuelle Währung.',noReserveData:'Noch keine Kapazitäts- oder ACU-Daten'});
Object.assign(i18n.fr, {reserveAuditLabel:'AUDIT DE RÉSERVE EN DIRECT',reserveHealthTitle:'Couverture ACU',reserveHealthCopy:'Calcul séparé par fournisseur, modèle et forfait. Seule la capacité réelle restante des nœuds actifs constitue la réserve.',outstandingAcu:'ACU à honorer',redeemableAcu:'ACU honorables maintenant',verifiedEarnedAcu:'Contributions vérifiées',promotionalIssuedAcu:'Essais accordés cumulés',coverageRatio:'Couverture du pool',activeReserve:'Réserve active',acuLiability:'Engagement ACU',acuClosedLoop:'⚠ ACU est un droit de service par pool, non transférable et non encaissable, pas une monnaie virtuelle.',noReserveData:'Aucune donnée de capacité ou de registre ACU'});
Object.assign(i18n.es, {reserveAuditLabel:'AUDITORÍA DE RESERVA EN VIVO',reserveHealthTitle:'Cobertura ACU',reserveHealthCopy:'Cálculo separado por proveedor, modelo y plan. Solo la capacidad real restante de nodos activos cuenta como reserva.',outstandingAcu:'ACU pendientes',redeemableAcu:'ACU canjeables ahora',verifiedEarnedAcu:'Contribución verificada emitida',promotionalIssuedAcu:'Pruebas concedidas acumuladas',coverageRatio:'Cobertura del fondo',activeReserve:'Reserva activa',acuLiability:'Pasivo ACU',acuClosedLoop:'⚠ ACU es un derecho de servicio por fondo, no transferible ni canjeable por dinero; no es moneda virtual.',noReserveData:'Aún no hay datos de capacidad o registro ACU'});
Object.assign(i18n.pt, {reserveAuditLabel:'AUDITORIA DE RESERVA AO VIVO',reserveHealthTitle:'Cobertura ACU',reserveHealthCopy:'Cálculo separado por provedor, modelo e plano. Só a capacidade real restante de nós ativos conta como reserva.',outstandingAcu:'ACU pendente',redeemableAcu:'ACU resgatável agora',verifiedEarnedAcu:'Contribuição verificada emitida',promotionalIssuedAcu:'Testes concedidos acumulados',coverageRatio:'Cobertura do pool',activeReserve:'Reserva ativa',acuLiability:'Passivo ACU',acuClosedLoop:'⚠ ACU é um direito de serviço por pool, intransferível e não sacável; não é moeda virtual.',noReserveData:'Ainda não há dados de capacidade ou registro ACU'});
Object.assign(i18n.it, {reserveAuditLabel:'REVISIONE RISERVA LIVE',reserveHealthTitle:'Copertura ACU',reserveHealthCopy:'Calcolo separato per provider, modello e piano. Solo la capacità reale residua dei nodi attivi vale come riserva.',outstandingAcu:'ACU da onorare',redeemableAcu:'ACU riscattabili ora',verifiedEarnedAcu:'Contributi verificati emessi',promotionalIssuedAcu:'Prove concesse cumulative',coverageRatio:'Copertura pool',activeReserve:'Riserva attiva',acuLiability:'Passività ACU',acuClosedLoop:'⚠ ACU è un diritto di servizio per pool, non trasferibile né monetizzabile; non è valuta virtuale.',noReserveData:'Nessun dato di capacità o registro ACU'});
Object.assign(i18n['zh-TW'], {reserveHealthCopy:'依供應商 / 模型 / 套餐獨立計算。當前覆蓋率依據活躍節點設定上限與已結算真實用量，尚未連接供應商帳單對帳。'});
Object.assign(i18n.ja, {reserveHealthCopy:'プロバイダー / モデル / プラン別に計算。現在のカバー率はノード設定上限と精算済み実利用量に基づき、プロバイダー請求との照合は未接続です。'});
Object.assign(i18n.ko, {reserveHealthCopy:'공급자 / 모델 / 플랜별로 계산합니다. 현재 커버리지는 노드 설정 한도와 정산된 실사용량 기준이며 공급자 청구 대조는 아직 연결되지 않았습니다.'});
Object.assign(i18n.de, {reserveHealthCopy:'Getrennt nach Anbieter, Modell und Tarif. Die aktuelle Deckung basiert auf konfigurierten Knotenlimits und abgerechneter realer Nutzung; der Abgleich mit Anbieterrechnungen fehlt noch.'});
Object.assign(i18n.fr, {reserveHealthCopy:'Calcul séparé par fournisseur, modèle et forfait. La couverture repose sur les limites configurées et l’usage réel réglé ; le rapprochement des factures fournisseur reste à connecter.'});
Object.assign(i18n.es, {reserveHealthCopy:'Cálculo separado por proveedor, modelo y plan. La cobertura usa límites configurados y uso real liquidado; aún falta conciliar la facturación del proveedor.'});
Object.assign(i18n.pt, {reserveHealthCopy:'Cálculo separado por provedor, modelo e plano. A cobertura usa limites configurados e uso real liquidado; a conciliação da fatura do provedor ainda não está conectada.'});
Object.assign(i18n.it, {reserveHealthCopy:'Calcolo separato per provider, modello e piano. La copertura usa limiti configurati e uso reale regolato; la riconciliazione delle fatture del provider non è ancora collegata.'});
Object.assign(i18n['zh-CN'], {companyGovernance:'公司治理',companyConsole:'公司控制台',platformOwner:'平台最高管理员',ownerAccount:'公司储备账户',ownerSecurityCopy:'唯一最高权限；可查看全局指标，但不显示任何供应商 API Key。',totalAccounts:'注册账户',activeCompanyCapacity:'公司可调度 ACU',promotionLiability:'未兑付赠送负债',activeNetworkNodes:'全网活跃节点',companyBacking:'公司承担',promotionCoverage:'赠送 ACU 逐池覆盖',companyReserveCopy:'历史注册赠送先消耗；剩余负债由公司账户接入的同池 API 容量承担。当前依据节点配置上限，尚未完成供应商账单对账。',connectCompanyReserve:'接入公司储备 API',companyReserve:'公司储备',promoOutstanding:'赠送负债',treasuryBalance:'公司自有 ACU',noCompanyPools:'暂无公司储备或赠送负债'});
Object.assign(i18n['zh-TW'], {companyGovernance:'公司治理',companyConsole:'公司控制台',platformOwner:'平台最高管理員',ownerAccount:'公司儲備帳戶',ownerSecurityCopy:'唯一最高權限；可查看全局指標，但不顯示任何供應商 API Key。',totalAccounts:'註冊帳戶',activeCompanyCapacity:'公司可調度 ACU',promotionLiability:'未償付贈送負債',activeNetworkNodes:'全網活躍節點',companyBacking:'公司承擔',promotionCoverage:'贈送 ACU 逐池覆蓋',companyReserveCopy:'歷史註冊贈送優先消耗；剩餘負債由公司帳戶的同池 API 容量承擔。目前依節點上限計算，尚未對接供應商帳單。',connectCompanyReserve:'接入公司儲備 API',companyReserve:'公司儲備',promoOutstanding:'贈送負債',treasuryBalance:'公司自有 ACU',noCompanyPools:'暫無公司儲備或贈送負債'});
Object.assign(i18n.en, {companyGovernance:'COMPANY GOVERNANCE',companyConsole:'Company control center',platformOwner:'Platform owner',ownerAccount:'Company reserve account',ownerSecurityCopy:'Sole highest privilege; can view system metrics but never any provider API Key.',totalAccounts:'Registered accounts',activeCompanyCapacity:'Company schedulable ACU',promotionLiability:'Outstanding grant liability',activeNetworkNodes:'Active network nodes',companyBacking:'COMPANY BACKING',promotionCoverage:'Grant coverage by pool',companyReserveCopy:'Historical signup grants are spent first. Remaining liability is backed by same-pool API capacity connected by the company account. Current figures use configured node caps and are not yet provider-bill reconciled.',connectCompanyReserve:'Connect company reserve API',companyReserve:'Company reserve',promoOutstanding:'Grant liability',treasuryBalance:'Company-owned ACU',noCompanyPools:'No company reserve or grant liability yet'});
Object.assign(i18n.ja, {companyGovernance:'会社ガバナンス',companyConsole:'会社管理センター',platformOwner:'プラットフォーム最高管理者',ownerAccount:'会社備蓄アカウント',ownerSecurityCopy:'唯一の最高権限。全体指標は閲覧可能ですが API Key は表示しません。',totalAccounts:'登録アカウント',activeCompanyCapacity:'会社の調度可能 ACU',promotionLiability:'未履行付与負債',activeNetworkNodes:'稼働中ネットワークノード',companyBacking:'会社負担',promotionCoverage:'プール別付与カバー率',companyReserveCopy:'過去の登録付与を先に消費し、残りは会社アカウントの同一プール API 容量で負担します。現在はノード設定上限基準で請求照合は未実施です。',connectCompanyReserve:'会社備蓄 API を接続',companyReserve:'会社備蓄',promoOutstanding:'付与負債',treasuryBalance:'会社保有 ACU',noCompanyPools:'会社備蓄または付与負債はありません'});
Object.assign(i18n.ko, {companyGovernance:'회사 거버넌스',companyConsole:'회사 관리 센터',platformOwner:'플랫폼 최고 관리자',ownerAccount:'회사 준비금 계정',ownerSecurityCopy:'유일한 최고 권한으로 전체 지표를 보지만 API Key는 표시하지 않습니다.',totalAccounts:'등록 계정',activeCompanyCapacity:'회사 조정 가능 ACU',promotionLiability:'미이행 지급 부채',activeNetworkNodes:'활성 네트워크 노드',companyBacking:'회사 부담',promotionCoverage:'풀별 지급 커버리지',companyReserveCopy:'과거 가입 지급을 먼저 사용하고 남은 부채는 회사 계정의 동일 풀 API 용량이 부담합니다. 현재는 노드 설정 한도 기준이며 청구 대조는 아직입니다.',connectCompanyReserve:'회사 준비금 API 연결',companyReserve:'회사 준비금',promoOutstanding:'지급 부채',treasuryBalance:'회사 보유 ACU',noCompanyPools:'회사 준비금 또는 지급 부채가 없습니다'});
Object.assign(i18n.de, {companyGovernance:'UNTERNEHMENSSTEUERUNG',companyConsole:'Unternehmenszentrale',platformOwner:'Plattforminhaber',ownerAccount:'Unternehmensreservekonto',ownerSecurityCopy:'Einzige Höchstberechtigung; sieht Systemkennzahlen, aber niemals Anbieter-API-Keys.',totalAccounts:'Registrierte Konten',activeCompanyCapacity:'Planbare Unternehmens-ACU',promotionLiability:'Offene Bonusverpflichtung',activeNetworkNodes:'Aktive Netzwerkknoten',companyBacking:'UNTERNEHMENSDECKUNG',promotionCoverage:'Bonusdeckung je Pool',companyReserveCopy:'Historische Anmeldeboni werden zuerst verbraucht. Der Rest wird durch gleichartige API-Kapazität des Unternehmenskontos gedeckt. Derzeit gelten konfigurierte Knotenlimits ohne Rechnungsabgleich.',connectCompanyReserve:'Unternehmensreserve-API verbinden',companyReserve:'Unternehmensreserve',promoOutstanding:'Bonusverpflichtung',treasuryBalance:'Unternehmenseigene ACU',noCompanyPools:'Noch keine Unternehmensreserve oder Bonusverpflichtung'});
Object.assign(i18n.fr, {companyGovernance:'GOUVERNANCE',companyConsole:'Centre de contrôle société',platformOwner:'Propriétaire de la plateforme',ownerAccount:'Compte de réserve société',ownerSecurityCopy:'Privilège maximal unique : voit les indicateurs, jamais les clés API fournisseur.',totalAccounts:'Comptes inscrits',activeCompanyCapacity:'ACU société planifiables',promotionLiability:'Dette de bonus restante',activeNetworkNodes:'Nœuds réseau actifs',companyBacking:'COUVERTURE SOCIÉTÉ',promotionCoverage:'Couverture des bonus par pool',companyReserveCopy:'Les anciens bonus sont consommés en premier. Le solde est couvert par la capacité API du même pool reliée au compte société. Limites configurées, sans rapprochement fournisseur pour l’instant.',connectCompanyReserve:'Connecter l’API de réserve',companyReserve:'Réserve société',promoOutstanding:'Dette de bonus',treasuryBalance:'ACU propres',noCompanyPools:'Aucune réserve ou dette de bonus'});
Object.assign(i18n.es, {companyGovernance:'GOBIERNO CORPORATIVO',companyConsole:'Centro de control de empresa',platformOwner:'Propietario de plataforma',ownerAccount:'Cuenta de reserva de empresa',ownerSecurityCopy:'Único privilegio máximo; ve métricas, nunca claves API de proveedores.',totalAccounts:'Cuentas registradas',activeCompanyCapacity:'ACU de empresa programables',promotionLiability:'Pasivo promocional pendiente',activeNetworkNodes:'Nodos de red activos',companyBacking:'RESPALDO DE EMPRESA',promotionCoverage:'Cobertura promocional por fondo',companyReserveCopy:'Los regalos históricos se gastan primero. El resto lo cubre capacidad API del mismo fondo conectada por la empresa. Usa límites configurados, aún sin conciliación del proveedor.',connectCompanyReserve:'Conectar API de reserva',companyReserve:'Reserva de empresa',promoOutstanding:'Pasivo promocional',treasuryBalance:'ACU propios',noCompanyPools:'Sin reserva o pasivo promocional'});
Object.assign(i18n.pt, {companyGovernance:'GOVERNANÇA CORPORATIVA',companyConsole:'Central da empresa',platformOwner:'Proprietário da plataforma',ownerAccount:'Conta de reserva da empresa',ownerSecurityCopy:'Único privilégio máximo; vê métricas, nunca chaves API de provedores.',totalAccounts:'Contas registradas',activeCompanyCapacity:'ACU da empresa agendáveis',promotionLiability:'Passivo promocional pendente',activeNetworkNodes:'Nós de rede ativos',companyBacking:'LASTRO DA EMPRESA',promotionCoverage:'Cobertura promocional por pool',companyReserveCopy:'Os brindes históricos são gastos primeiro. O restante é coberto por capacidade API do mesmo pool conectada pela empresa. Usa limites configurados, ainda sem conciliação do provedor.',connectCompanyReserve:'Conectar API de reserva',companyReserve:'Reserva da empresa',promoOutstanding:'Passivo promocional',treasuryBalance:'ACU próprios',noCompanyPools:'Sem reserva ou passivo promocional'});
Object.assign(i18n.it, {companyGovernance:'GOVERNANCE AZIENDALE',companyConsole:'Centro di controllo aziendale',platformOwner:'Proprietario piattaforma',ownerAccount:'Conto riserva aziendale',ownerSecurityCopy:'Unico privilegio massimo; vede le metriche, mai le API Key dei provider.',totalAccounts:'Account registrati',activeCompanyCapacity:'ACU aziendali pianificabili',promotionLiability:'Passività promozionale residua',activeNetworkNodes:'Nodi di rete attivi',companyBacking:'COPERTURA AZIENDALE',promotionCoverage:'Copertura promozionale per pool',companyReserveCopy:'I bonus storici vengono spesi per primi. Il residuo è coperto da capacità API dello stesso pool collegata dall’azienda. Usa limiti configurati, senza riconciliazione del provider.',connectCompanyReserve:'Collega API di riserva',companyReserve:'Riserva aziendale',promoOutstanding:'Passività promozionale',treasuryBalance:'ACU aziendali',noCompanyPools:'Nessuna riserva o passività promozionale'});
Object.assign(i18n['zh-CN'], {rateBoardLabel:'ACU 换算牌价',rateBoardTitle:'Token / ACU 模型换算率',rateBoardCopy:'像外汇牌价一样统一展示，但只用于计算不同模型的服务消耗；比率由模型权重决定，不是法币价格。',tokenAmount:'Token 数量',selectRateModel:'换算模型',estimatedAcu:'换算结果',rateBoundary:'结算向上取整；每笔请求冻结当时比率版本。ACU 没有利息、汇兑收益或现金价值。',rateModel:'供应商 / 模型',perThousandToken:'1,000 token 兑换',tokensPerAcu:'1 ACU 约合',perMillionToken:'100 万 token 兑换',rateUnavailable:'暂无换算率数据'});
Object.assign(i18n['zh-CN'], {mediaUnitImage:'按张计费',mediaUnitSecond:'按秒计费'});
Object.assign(i18n['zh-TW'], {rateBoardLabel:'ACU 換算牌價',rateBoardTitle:'Token / ACU 模型換算率',rateBoardCopy:'類似匯率牌價統一顯示，但僅用於模型服務消耗，不是法幣價格。',tokenAmount:'Token 數量',selectRateModel:'換算模型',estimatedAcu:'換算結果',rateBoundary:'結算向上取整，每筆請求凍結當時版本。ACU 沒有利息、匯兑收益或現金價值。',rateModel:'供應商 / 模型',perThousandToken:'1,000 token 換算',tokensPerAcu:'1 ACU 約合',perMillionToken:'100 萬 token 換算',rateUnavailable:'暫無換算率資料'});
Object.assign(i18n.en, {rateBoardLabel:'ACU RATE BOARD',rateBoardTitle:'Token / ACU model rates',rateBoardCopy:'Presented like an FX board for easy comparison, but used only to normalize model service consumption. Rates are model weights, not fiat prices.',tokenAmount:'Token amount',selectRateModel:'Model',estimatedAcu:'Converted amount',rateBoundary:'Settlement rounds up and every request freezes its rate version. ACU earns no interest, FX return, or cash value.',rateModel:'Provider / model',perThousandToken:'Per 1,000 token',tokensPerAcu:'1 ACU equals about',perMillionToken:'Per 1M token',rateUnavailable:'No model rate data available'});
Object.assign(i18n.en, {mediaUnitImage:'Per image',mediaUnitSecond:'Per video second'});
Object.assign(i18n.ja, {rateBoardLabel:'ACU 換算ボード',rateBoardTitle:'Token / ACU モデル換算率',rateBoardCopy:'比較しやすいよう為替表風に表示しますが、モデルサービスの消費換算にだけ使用し、通貨価格ではありません。',tokenAmount:'Token 数',selectRateModel:'換算モデル',estimatedAcu:'換算結果',rateBoundary:'精算は切り上げ、各リクエストは当時の版を固定。ACU に利息、為替収益、現金価値はありません。',rateModel:'プロバイダー / モデル',perThousandToken:'1,000 token 当たり',tokensPerAcu:'1 ACU 約',perMillionToken:'100万 token 当たり',rateUnavailable:'換算率データなし'});
Object.assign(i18n.ko, {rateBoardLabel:'ACU 환산표',rateBoardTitle:'Token / ACU 모델 환산율',rateBoardCopy:'비교를 위해 환율표처럼 표시하지만 모델 서비스 소모 환산에만 사용하며 화폐 가격이 아닙니다.',tokenAmount:'Token 수량',selectRateModel:'환산 모델',estimatedAcu:'환산 결과',rateBoundary:'정산은 올림하고 요청마다 당시 버전을 고정합니다. ACU에는 이자·환차익·현금 가치가 없습니다.',rateModel:'공급자 / 모델',perThousandToken:'1,000 token당',tokensPerAcu:'1 ACU 약',perMillionToken:'100만 token당',rateUnavailable:'환산율 데이터 없음'});
Object.assign(i18n.de, {rateBoardLabel:'ACU-UMRECHNUNG',rateBoardTitle:'Token-/ACU-Modellkurse',rateBoardCopy:'Zur einfachen Gegenüberstellung wie eine Devisentafel dargestellt, jedoch nur zur Normierung des Modellverbrauchs und nicht als Geldkurs.',tokenAmount:'Token-Menge',selectRateModel:'Modell',estimatedAcu:'Umrechnung',rateBoundary:'Abrechnung wird aufgerundet; jede Anfrage fixiert ihre Kursversion. ACU hat keine Zinsen, Wechselgewinne oder Barwert.',rateModel:'Anbieter / Modell',perThousandToken:'Je 1.000 Token',tokensPerAcu:'1 ACU entspricht ca.',perMillionToken:'Je 1 Mio. Token',rateUnavailable:'Keine Kursdaten verfügbar'});
Object.assign(i18n.fr, {rateBoardLabel:'BARÈME ACU',rateBoardTitle:'Taux Token / ACU par modèle',rateBoardCopy:'Présenté comme un tableau de change pour comparer, mais uniquement pour normaliser la consommation des modèles, sans prix monétaire.',tokenAmount:'Nombre de tokens',selectRateModel:'Modèle',estimatedAcu:'Conversion',rateBoundary:'Le règlement arrondit au supérieur et fige la version par requête. ACU ne produit ni intérêt, ni gain de change, ni valeur en espèces.',rateModel:'Fournisseur / modèle',perThousandToken:'Pour 1 000 tokens',tokensPerAcu:'1 ACU vaut environ',perMillionToken:'Pour 1 M de tokens',rateUnavailable:'Aucun taux disponible'});
Object.assign(i18n.es, {rateBoardLabel:'TABLA DE CONVERSIÓN ACU',rateBoardTitle:'Tasas Token / ACU por modelo',rateBoardCopy:'Se presenta como una tabla de divisas para comparar, pero solo normaliza el consumo del modelo; no es un precio monetario.',tokenAmount:'Cantidad de tokens',selectRateModel:'Modelo',estimatedAcu:'Conversión',rateBoundary:'La liquidación redondea hacia arriba y congela la versión por solicitud. ACU no genera intereses, ganancias cambiarias ni valor en efectivo.',rateModel:'Proveedor / modelo',perThousandToken:'Por 1.000 tokens',tokensPerAcu:'1 ACU equivale aprox.',perMillionToken:'Por 1 M de tokens',rateUnavailable:'No hay tasas disponibles'});
Object.assign(i18n.pt, {rateBoardLabel:'TABELA DE CONVERSÃO ACU',rateBoardTitle:'Taxas Token / ACU por modelo',rateBoardCopy:'Exibida como uma tabela cambial para comparação, mas apenas normaliza o consumo do modelo; não é preço monetário.',tokenAmount:'Quantidade de tokens',selectRateModel:'Modelo',estimatedAcu:'Conversão',rateBoundary:'A liquidação arredonda para cima e fixa a versão por solicitação. ACU não rende juros, ganho cambial ou valor em dinheiro.',rateModel:'Provedor / modelo',perThousandToken:'Por 1.000 tokens',tokensPerAcu:'1 ACU equivale a aprox.',perMillionToken:'Por 1 mi. de tokens',rateUnavailable:'Sem taxas disponíveis'});
Object.assign(i18n.it, {rateBoardLabel:'TABELLA DI CONVERSIONE ACU',rateBoardTitle:'Tassi Token / ACU per modello',rateBoardCopy:'Presentata come una tabella valutaria per il confronto, ma serve solo a normalizzare il consumo dei modelli; non è un prezzo monetario.',tokenAmount:'Quantità di token',selectRateModel:'Modello',estimatedAcu:'Conversione',rateBoundary:'Il saldo arrotonda per eccesso e blocca la versione per richiesta. ACU non produce interessi, guadagni di cambio o valore in contanti.',rateModel:'Provider / modello',perThousandToken:'Per 1.000 token',tokensPerAcu:'1 ACU equivale a circa',perMillionToken:'Per 1 M token',rateUnavailable:'Nessun tasso disponibile'});
Object.assign(i18n['zh-CN'], {officialCatalog:'官方模型参考目录',filterProvider:'筛选供应商',allProviders:'全部供应商',catalogCount:'个可比模型',catalogOfficialPrice:'官方标准价 / 100万 token',catalogReferenceRate:'参考 ACU / 1,000 token',catalogIntegrated:'已真实接入',catalogPending:'待接入',priceUnavailable:'官方未公开稳定单价',catalogMethod:'参考 ACU 按标准价格的 75% 输入 + 25% 输出计算；人民币价格使用版本中冻结的审计汇率。它是待审核指数，不会自动改变真实结算。'});
Object.assign(i18n['zh-TW'], {officialCatalog:'官方模型參考目錄',filterProvider:'篩選供應商',allProviders:'全部供應商',catalogCount:'個可比模型',catalogOfficialPrice:'官方標準價 / 百萬 token',catalogReferenceRate:'參考 ACU / 1,000 token',catalogIntegrated:'已實際接入',catalogPending:'待接入',priceUnavailable:'官方未公開穩定單價',catalogMethod:'參考 ACU 以標準價格的 75% 輸入 + 25% 輸出計算；人民幣價格使用版本凍結的審計匯率，不會自動改變實際結算。'});
Object.assign(i18n.en, {officialCatalog:'Official model reference catalog',filterProvider:'Filter provider',allProviders:'All providers',catalogCount:'comparable models',catalogOfficialPrice:'Official standard / 1M tokens',catalogReferenceRate:'Reference ACU / 1,000 tokens',catalogIntegrated:'Integrated',catalogPending:'Pending integration',priceUnavailable:'No stable public unit price',catalogMethod:'Reference ACU uses a 75% input + 25% output standard-price mix. CNY uses the version-frozen audit FX. This review index never changes live settlement automatically.'});
Object.assign(i18n.ja, {officialCatalog:'公式モデル参考カタログ',filterProvider:'プロバイダー絞り込み',allProviders:'すべて',catalogCount:'比較可能モデル',catalogOfficialPrice:'公式標準価格 / 100万 token',catalogReferenceRate:'参考 ACU / 1,000 token',catalogIntegrated:'接続済み',catalogPending:'接続待ち',priceUnavailable:'安定した公開単価なし',catalogMethod:'参考 ACU は標準価格の入力75%＋出力25%で算出。CNY は版固定監査レートを使用し、実精算を自動変更しません。'});
Object.assign(i18n.ko, {officialCatalog:'공식 모델 참고 목록',filterProvider:'공급자 필터',allProviders:'모든 공급자',catalogCount:'비교 가능 모델',catalogOfficialPrice:'공식 표준가 / 100만 token',catalogReferenceRate:'참고 ACU / 1,000 token',catalogIntegrated:'실제 연동',catalogPending:'연동 예정',priceUnavailable:'안정적인 공개 단가 없음',catalogMethod:'참고 ACU는 표준 가격의 입력 75% + 출력 25%로 계산하며 CNY는 버전 고정 감사 환율을 사용합니다. 실제 정산은 자동 변경되지 않습니다.'});
Object.assign(i18n.de, {officialCatalog:'Offizieller Modellkatalog',filterProvider:'Anbieter filtern',allProviders:'Alle Anbieter',catalogCount:'vergleichbare Modelle',catalogOfficialPrice:'Offizieller Standard / 1 Mio. Token',catalogReferenceRate:'Referenz-ACU / 1.000 Token',catalogIntegrated:'Integriert',catalogPending:'Integration ausstehend',priceUnavailable:'Kein stabiler öffentlicher Preis',catalogMethod:'Referenz-ACU nutzt 75 % Eingabe + 25 % Ausgabe zum Standardpreis; CNY nutzt den versionierten Prüfkurs. Keine automatische Änderung der Abrechnung.'});
Object.assign(i18n.fr, {officialCatalog:'Catalogue officiel de référence',filterProvider:'Filtrer le fournisseur',allProviders:'Tous les fournisseurs',catalogCount:'modèles comparables',catalogOfficialPrice:'Tarif officiel / 1 M tokens',catalogReferenceRate:'ACU de référence / 1 000 tokens',catalogIntegrated:'Intégré',catalogPending:'Intégration à venir',priceUnavailable:'Aucun tarif public stable',catalogMethod:'L’ACU de référence combine 75 % entrée + 25 % sortie au tarif standard. Le CNY utilise le taux d’audit figé par version, sans modifier automatiquement le règlement.'});
Object.assign(i18n.es, {officialCatalog:'Catálogo oficial de referencia',filterProvider:'Filtrar proveedor',allProviders:'Todos los proveedores',catalogCount:'modelos comparables',catalogOfficialPrice:'Precio oficial / 1 M tokens',catalogReferenceRate:'ACU de referencia / 1.000 tokens',catalogIntegrated:'Integrado',catalogPending:'Pendiente',priceUnavailable:'Sin precio público estable',catalogMethod:'El ACU de referencia combina 75 % entrada + 25 % salida al precio estándar. CNY usa el cambio de auditoría fijado por versión y no altera la liquidación.'});
Object.assign(i18n.pt, {officialCatalog:'Catálogo oficial de referência',filterProvider:'Filtrar provedor',allProviders:'Todos os provedores',catalogCount:'modelos comparáveis',catalogOfficialPrice:'Preço oficial / 1 mi. tokens',catalogReferenceRate:'ACU de referência / 1.000 tokens',catalogIntegrated:'Integrado',catalogPending:'Pendente',priceUnavailable:'Sem preço público estável',catalogMethod:'O ACU de referência combina 75% entrada + 25% saída no preço padrão. CNY usa câmbio de auditoria fixado por versão e não altera a liquidação.'});
Object.assign(i18n.it, {officialCatalog:'Catalogo ufficiale di riferimento',filterProvider:'Filtra provider',allProviders:'Tutti i provider',catalogCount:'modelli confrontabili',catalogOfficialPrice:'Prezzo ufficiale / 1 M token',catalogReferenceRate:'ACU di riferimento / 1.000 token',catalogIntegrated:'Integrato',catalogPending:'In attesa',priceUnavailable:'Nessun prezzo pubblico stabile',catalogMethod:'L’ACU di riferimento combina 75% input + 25% output al prezzo standard. CNY usa il cambio di audit fissato per versione e non cambia il saldo reale.'});
Object.assign(i18n['zh-CN'], {planCatalog:'API 套餐与容量产品',planCatalogCopy:'套餐按厂商原始计量单位展示；只有明确允许代理调度的 API 余额或企业容量才能进入公共池。',planCount:'种产品',planPrice:'官方价格',planQuota:'额度规则',planModels:'适用模型',planCredential:'密钥类型',planRestricted:'仅本人使用 · 不可进公共池',planReview:'需条款审核',planContract:'企业签约容量',perMonth:'每月',perDay:'每日',perPoints:'每 1,000 积分',payg:'按量计费'});
Object.assign(i18n['zh-TW'], {planCatalog:'API 套餐與容量產品',planCatalogCopy:'套餐依廠商原始計量單位顯示；僅明確允許代理調度的 API 餘額或企業容量可進入公共池。',planCount:'種產品',planPrice:'官方價格',planQuota:'額度規則',planModels:'適用模型',planCredential:'金鑰類型',planRestricted:'僅本人使用 · 不可進公共池',planReview:'需條款審核',planContract:'企業簽約容量',perMonth:'每月',perDay:'每日',perPoints:'每 1,000 積分',payg:'按量計費'});
Object.assign(i18n.en, {planCatalog:'API plans and capacity products',planCatalogCopy:'Plans retain provider-native units. Only API balances or enterprise capacity that explicitly permit delegated routing may enter the public pool.',planCount:'products',planPrice:'Official price',planQuota:'Quota rule',planModels:'Models',planCredential:'Credential',planRestricted:'Personal use only · public pool blocked',planReview:'Terms review required',planContract:'Enterprise contracted capacity',perMonth:'per month',perDay:'per day',perPoints:'per 1,000 points',payg:'pay as you go'});
Object.assign(i18n.ja, {planCatalog:'API プランと容量商品',planCatalogCopy:'プランは提供元の単位で表示し、代理調度を明示的に許可する API 残高または企業容量のみ共有プールに参加できます。',planCount:'商品',planPrice:'公式価格',planQuota:'上限ルール',planModels:'対象モデル',planCredential:'キー種別',planRestricted:'本人利用のみ · 共有不可',planReview:'規約審査が必要',planContract:'企業契約容量',perMonth:'月額',perDay:'日額',perPoints:'1,000ポイントごと',payg:'従量課金'});
Object.assign(i18n.ko, {planCatalog:'API 요금제 및 용량 상품',planCatalogCopy:'공급자 원래 단위로 표시하며 위임 라우팅을 명시적으로 허용한 API 잔액이나 기업 용량만 공용 풀에 참여할 수 있습니다.',planCount:'개 상품',planPrice:'공식 가격',planQuota:'한도 규칙',planModels:'지원 모델',planCredential:'키 유형',planRestricted:'본인 전용 · 공용 풀 불가',planReview:'약관 검토 필요',planContract:'기업 계약 용량',perMonth:'월',perDay:'일',perPoints:'1,000 포인트당',payg:'사용량 기반'});
Object.assign(i18n.de, {planCatalog:'API-Tarife und Kapazitätsprodukte',planCatalogCopy:'Tarife bleiben in Anbietereinheiten. Nur ausdrücklich delegierbare API-Guthaben oder Unternehmenskapazität dürfen in den öffentlichen Pool.',planCount:'Produkte',planPrice:'Offizieller Preis',planQuota:'Kontingentregel',planModels:'Modelle',planCredential:'Schlüsseltyp',planRestricted:'Nur Eigennutzung · kein öffentlicher Pool',planReview:'AGB-Prüfung nötig',planContract:'Vertragskapazität',perMonth:'pro Monat',perDay:'pro Tag',perPoints:'pro 1.000 Punkte',payg:'nutzungsabhängig'});
Object.assign(i18n.fr, {planCatalog:'Forfaits API et produits de capacité',planCatalogCopy:'Les unités d’origine sont conservées. Seuls les soldes API ou capacités d’entreprise autorisant explicitement le routage délégué rejoignent le pool public.',planCount:'produits',planPrice:'Prix officiel',planQuota:'Règle de quota',planModels:'Modèles',planCredential:'Type de clé',planRestricted:'Usage personnel · pool public interdit',planReview:'Examen des conditions requis',planContract:'Capacité sous contrat',perMonth:'par mois',perDay:'par jour',perPoints:'par 1 000 points',payg:'à l’usage'});
Object.assign(i18n.es, {planCatalog:'Planes API y productos de capacidad',planCatalogCopy:'Se conservan las unidades del proveedor. Solo saldos API o capacidad empresarial que permitan enrutamiento delegado pueden entrar al fondo público.',planCount:'productos',planPrice:'Precio oficial',planQuota:'Regla de cuota',planModels:'Modelos',planCredential:'Tipo de clave',planRestricted:'Solo uso personal · fondo público bloqueado',planReview:'Requiere revisar términos',planContract:'Capacidad contratada',perMonth:'al mes',perDay:'al día',perPoints:'por 1.000 puntos',payg:'pago por uso'});
Object.assign(i18n.pt, {planCatalog:'Planos de API e produtos de capacidade',planCatalogCopy:'As unidades originais são mantidas. Só saldos API ou capacidade empresarial que permitam roteamento delegado entram no pool público.',planCount:'produtos',planPrice:'Preço oficial',planQuota:'Regra de cota',planModels:'Modelos',planCredential:'Tipo de chave',planRestricted:'Uso pessoal · pool público bloqueado',planReview:'Revisão de termos necessária',planContract:'Capacidade contratada',perMonth:'por mês',perDay:'por dia',perPoints:'por 1.000 pontos',payg:'por uso'});
Object.assign(i18n.it, {planCatalog:'Piani API e prodotti di capacità',planCatalogCopy:'Le unità del provider restano invariate. Solo saldi API o capacità aziendale che consentono il routing delegato entrano nel pool pubblico.',planCount:'prodotti',planPrice:'Prezzo ufficiale',planQuota:'Regola quota',planModels:'Modelli',planCredential:'Tipo chiave',planRestricted:'Solo uso personale · pool pubblico bloccato',planReview:'Verifica termini richiesta',planContract:'Capacità contrattuale',perMonth:'al mese',perDay:'al giorno',perPoints:'per 1.000 punti',payg:'a consumo'});
Object.assign(i18n['zh-CN'], {tokenizerBoundary:'不同供应商的 tokenizer 计数口径不同，因此这是服务归一化比率，不代表不同模型的原始 token 完全等价。'});
Object.assign(i18n['zh-TW'], {tokenizerBoundary:'不同供應商的 tokenizer 計數不同，因此這是服務歸一化比率，不代表原始 token 完全等價。'});
Object.assign(i18n.en, {tokenizerBoundary:'Provider tokenizers count differently, so this is a service-normalization rate; raw tokens from different models are not perfectly equivalent.'});
Object.assign(i18n.ja, {tokenizerBoundary:'プロバイダーごとに tokenizer の計数が異なるため、これはサービス正規化率であり、生 token が完全に等価という意味ではありません。'});
Object.assign(i18n.ko, {tokenizerBoundary:'공급자별 tokenizer 계수 방식이 다르므로 이 비율은 서비스 표준화용이며 원시 token이 완전히 동일하다는 뜻은 아닙니다.'});
Object.assign(i18n.de, {tokenizerBoundary:'Tokenizer zählen je Anbieter unterschiedlich. Dies ist daher ein Dienst-Normierungskurs; Roh-Token verschiedener Modelle sind nicht vollständig gleichwertig.'});
Object.assign(i18n.fr, {tokenizerBoundary:'Les tokenizers comptent différemment selon le fournisseur : ce taux normalise le service, sans rendre les tokens bruts parfaitement équivalents.'});
Object.assign(i18n.es, {tokenizerBoundary:'Los tokenizers cuentan de forma distinta según el proveedor; esta tasa normaliza el servicio y no hace equivalentes los tokens brutos.'});
Object.assign(i18n.pt, {tokenizerBoundary:'Os tokenizers contam de forma diferente por provedor; esta taxa normaliza o serviço e não torna tokens brutos perfeitamente equivalentes.'});
Object.assign(i18n.it, {tokenizerBoundary:'I tokenizer contano diversamente per provider: questo tasso normalizza il servizio e non rende i token grezzi perfettamente equivalenti.'});
Object.assign(i18n['zh-CN'], {livePools:'真实容量池',liveNodes:'当前可用节点',syncedNow:'刚刚同步',noLivePools:'当前没有可调度的真实容量池',dailyCapacity:'今日配置上限',scheduleAllDay:'全天可调度',scheduleWindow:'共享窗口',availableNow:'当前可用',notAvailableNow:'当前不可用',realQuoteBasis:'报价只依据实时节点、容量和账户 ACU',noRouteAvailable:'没有符合条件的实时容量池'});
Object.assign(i18n.en, {livePools:'live capacity pools',liveNodes:'available nodes now',syncedNow:'synced just now',noLivePools:'No live capacity pool is currently schedulable',dailyCapacity:'configured daily limit',scheduleAllDay:'Available all day',scheduleWindow:'Sharing window',availableNow:'Available now',notAvailableNow:'Unavailable now',realQuoteBasis:'Quote uses only live nodes, capacity, and account ACU',noRouteAvailable:'No eligible live capacity pool'});
Object.assign(i18n['zh-TW'], {livePools:'真實容量池',liveNodes:'目前可用節點',syncedNow:'剛剛同步',noLivePools:'目前沒有可調度的真實容量池',dailyCapacity:'今日設定上限',scheduleAllDay:'全天可調度',scheduleWindow:'共享時段',availableNow:'目前可用',notAvailableNow:'目前不可用',realQuoteBasis:'報價只依據即時節點、容量和帳戶 ACU',noRouteAvailable:'沒有符合條件的即時容量池'});
Object.assign(i18n.ja, {livePools:'実容量プール',liveNodes:'現在利用可能なノード',syncedNow:'たった今同期',noLivePools:'現在利用可能な実容量プールはありません',dailyCapacity:'本日の設定上限',scheduleAllDay:'終日利用可能',scheduleWindow:'共有時間帯',availableNow:'現在利用可能',notAvailableNow:'現在利用不可',realQuoteBasis:'見積りは実ノード・容量・ACUのみを使用',noRouteAvailable:'条件を満たす実容量プールがありません'});
Object.assign(i18n.ko, {livePools:'실제 용량 풀',liveNodes:'현재 사용 가능 노드',syncedNow:'방금 동기화됨',noLivePools:'현재 예약 가능한 실제 용량 풀이 없습니다',dailyCapacity:'오늘 설정 한도',scheduleAllDay:'하루 종일 사용 가능',scheduleWindow:'공유 시간대',availableNow:'현재 사용 가능',notAvailableNow:'현재 사용 불가',realQuoteBasis:'견적은 실제 노드, 용량 및 계정 ACU만 사용',noRouteAvailable:'조건에 맞는 실제 용량 풀이 없습니다'});
Object.assign(i18n.de, {livePools:'Live-Kapazitätspools',liveNodes:'jetzt verfügbare Knoten',syncedNow:'gerade synchronisiert',noLivePools:'Derzeit ist kein echter Kapazitätspool verfügbar',dailyCapacity:'konfiguriertes Tageslimit',scheduleAllDay:'Ganztägig verfügbar',scheduleWindow:'Freigabefenster',availableNow:'Jetzt verfügbar',notAvailableNow:'Jetzt nicht verfügbar',realQuoteBasis:'Angebot basiert nur auf Live-Knoten, Kapazität und Konto-ACU',noRouteAvailable:'Kein geeigneter Live-Kapazitätspool'});
Object.assign(i18n.fr, {livePools:'pools de capacité réels',liveNodes:'nœuds disponibles maintenant',syncedNow:'synchronisé à l’instant',noLivePools:'Aucun pool réel n’est actuellement disponible',dailyCapacity:'limite quotidienne configurée',scheduleAllDay:'Disponible toute la journée',scheduleWindow:'Plage de partage',availableNow:'Disponible maintenant',notAvailableNow:'Indisponible maintenant',realQuoteBasis:'Le devis utilise uniquement les nœuds, la capacité et les ACU réels',noRouteAvailable:'Aucun pool réel admissible'});
Object.assign(i18n.es, {livePools:'fondos de capacidad reales',liveNodes:'nodos disponibles ahora',syncedNow:'sincronizado ahora',noLivePools:'No hay fondos reales disponibles para programar',dailyCapacity:'límite diario configurado',scheduleAllDay:'Disponible todo el día',scheduleWindow:'Horario compartido',availableNow:'Disponible ahora',notAvailableNow:'No disponible ahora',realQuoteBasis:'La cotización usa solo nodos, capacidad y ACU reales',noRouteAvailable:'No hay un fondo real apto'});
Object.assign(i18n.pt, {livePools:'pools de capacidade reais',liveNodes:'nós disponíveis agora',syncedNow:'sincronizado agora',noLivePools:'Nenhum pool real está disponível para agendamento',dailyCapacity:'limite diário configurado',scheduleAllDay:'Disponível o dia todo',scheduleWindow:'Janela de compartilhamento',availableNow:'Disponível agora',notAvailableNow:'Indisponível agora',realQuoteBasis:'A cotação usa apenas nós, capacidade e ACU reais',noRouteAvailable:'Nenhum pool real elegível'});
Object.assign(i18n.it, {livePools:'pool di capacità reali',liveNodes:'nodi ora disponibili',syncedNow:'sincronizzato ora',noLivePools:'Nessun pool reale è attualmente disponibile',dailyCapacity:'limite giornaliero configurato',scheduleAllDay:'Disponibile tutto il giorno',scheduleWindow:'Finestra di condivisione',availableNow:'Disponibile ora',notAvailableNow:'Non disponibile ora',realQuoteBasis:'Il preventivo usa solo nodi, capacità e ACU reali',noRouteAvailable:'Nessun pool reale idoneo'});
Object.assign(i18n['zh-CN'], {utilization:'今日容量使用率',routingCopy:'根据实时可用节点、模型能力和当前池 ACU 选择可执行路由。',capacityBackedCopy:'显示当前活跃节点真实上限、已用量和此刻可调度容量。'});
Object.assign(i18n.en, {utilization:'Today’s capacity usage',routingCopy:'Choose an executable route from live nodes, model capability, and current pool ACU.',capacityBackedCopy:'Shows real limits, usage, and currently schedulable capacity from active nodes.'});
Object.assign(i18n['zh-TW'], {utilization:'今日容量使用率',routingCopy:'依據即時節點、模型能力和目前池 ACU 選擇可執行路由。',capacityBackedCopy:'顯示目前活躍節點的真實上限、用量和可調度容量。'});
Object.assign(i18n.ja, {utilization:'本日の容量使用率',routingCopy:'実ノード、モデル性能、現在のACUから実行可能な経路を選択します。',capacityBackedCopy:'稼働ノードの実上限、使用量、現在利用可能な容量を表示します。'});
Object.assign(i18n.ko, {utilization:'오늘 용량 사용률',routingCopy:'실시간 노드, 모델 기능 및 현재 ACU로 실행 가능한 경로를 선택합니다.',capacityBackedCopy:'활성 노드의 실제 한도, 사용량 및 현재 예약 가능한 용량을 표시합니다.'});
Object.assign(i18n.de, {utilization:'Heutige Kapazitätsnutzung',routingCopy:'Aus Live-Knoten, Modellfähigkeit und aktuellem Pool-ACU eine ausführbare Route wählen.',capacityBackedCopy:'Zeigt reale Limits, Nutzung und aktuell planbare Kapazität aktiver Knoten.'});
Object.assign(i18n.fr, {utilization:'Utilisation de capacité aujourd’hui',routingCopy:'Choisit une route exécutable selon les nœuds réels, la capacité du modèle et les ACU du pool.',capacityBackedCopy:'Affiche les limites, l’usage et la capacité réellement disponible des nœuds actifs.'});
Object.assign(i18n.es, {utilization:'Uso de capacidad hoy',routingCopy:'Elige una ruta ejecutable según nodos reales, capacidad del modelo y ACU actual del fondo.',capacityBackedCopy:'Muestra límites, uso y capacidad programable reales de los nodos activos.'});
Object.assign(i18n.pt, {utilization:'Uso de capacidade hoje',routingCopy:'Escolhe uma rota executável usando nós reais, capacidade do modelo e ACU atual do pool.',capacityBackedCopy:'Mostra limites, uso e capacidade realmente disponível dos nós ativos.'});
Object.assign(i18n.it, {utilization:'Utilizzo capacità di oggi',routingCopy:'Sceglie un percorso eseguibile usando nodi reali, capacità del modello e ACU del pool.',capacityBackedCopy:'Mostra limiti, uso e capacità realmente disponibile dei nodi attivi.'});

Object.assign(i18n['zh-CN'], {requestProfileLabel:'快速路由',describeTask:'输入请求即可',autoRouteNote:'默认根据实时可用节点、模型能力和该池 ACU 自动匹配。',advancedOptions:'偏好设置（可选）',calculate:'自动匹配容量池',readyLabel:'实时路由',describeFirst:'等待请求',routePlaceholder:'提交后只显示当前真正可执行的容量池。'});
Object.assign(i18n['zh-TW'], {requestProfileLabel:'快速路由',describeTask:'輸入請求即可',autoRouteNote:'預設依即時可用節點、模型能力與該池 ACU 自動配對。',advancedOptions:'偏好設定（選填）',calculate:'自動配對容量池',readyLabel:'即時路由',describeFirst:'等待請求',routePlaceholder:'送出後僅顯示目前真正可執行的容量池。'});
Object.assign(i18n.en, {requestProfileLabel:'Quick route',describeTask:'Enter your request',autoRouteNote:'Live nodes, model capability and pool ACU are matched automatically by default.',advancedOptions:'Preferences (optional)',calculate:'Match capacity automatically',readyLabel:'Live routing',describeFirst:'Waiting for a request',routePlaceholder:'Only capacity pools that can actually execute now will be shown.'});
Object.assign(i18n.ja, {requestProfileLabel:'クイックルート',describeTask:'リクエストを入力',autoRouteNote:'稼働中のノード、モデル能力、プール ACU から自動選択します。',advancedOptions:'設定（任意）',calculate:'容量プールを自動選択',readyLabel:'ライブルーティング',describeFirst:'リクエスト待ち',routePlaceholder:'現在実行可能な容量プールのみ表示します。'});
Object.assign(i18n.ko, {requestProfileLabel:'빠른 라우팅',describeTask:'요청을 입력하세요',autoRouteNote:'현재 사용 가능한 노드, 모델 능력, 풀 ACU를 자동으로 매칭합니다.',advancedOptions:'선호 설정(선택)',calculate:'용량 풀 자동 매칭',readyLabel:'실시간 라우팅',describeFirst:'요청 대기 중',routePlaceholder:'현재 실제로 실행 가능한 용량 풀만 표시합니다.'});
Object.assign(i18n.de, {requestProfileLabel:'Schnellroute',describeTask:'Anfrage eingeben',autoRouteNote:'Aktive Knoten, Modellfähigkeit und Pool-ACU werden standardmäßig automatisch abgeglichen.',advancedOptions:'Einstellungen (optional)',calculate:'Kapazität automatisch zuordnen',readyLabel:'Live-Routing',describeFirst:'Warten auf Anfrage',routePlaceholder:'Es werden nur aktuell wirklich ausführbare Kapazitätspools angezeigt.'});
Object.assign(i18n.fr, {requestProfileLabel:'Routage rapide',describeTask:'Saisissez votre requête',autoRouteNote:'Les nœuds actifs, la capacité du modèle et les ACU du pool sont associés automatiquement.',advancedOptions:'Préférences (facultatif)',calculate:'Associer automatiquement',readyLabel:'Routage en direct',describeFirst:'En attente d’une requête',routePlaceholder:'Seuls les pools réellement exécutables maintenant seront affichés.'});
Object.assign(i18n.es, {requestProfileLabel:'Ruta rápida',describeTask:'Introduce tu solicitud',autoRouteNote:'Los nodos activos, la capacidad del modelo y los ACU del fondo se combinan automáticamente.',advancedOptions:'Preferencias (opcional)',calculate:'Asignar capacidad automáticamente',readyLabel:'Enrutamiento en vivo',describeFirst:'Esperando una solicitud',routePlaceholder:'Solo se muestran fondos de capacidad ejecutables ahora.'});
Object.assign(i18n.pt, {requestProfileLabel:'Rota rápida',describeTask:'Introduza o pedido',autoRouteNote:'Nós ativos, capacidade do modelo e ACU do pool são combinados automaticamente.',advancedOptions:'Preferências (opcional)',calculate:'Associar capacidade automaticamente',readyLabel:'Roteamento em tempo real',describeFirst:'A aguardar pedido',routePlaceholder:'Apenas aparecem pools realmente executáveis agora.'});
Object.assign(i18n.it, {requestProfileLabel:'Instradamento rapido',describeTask:'Inserisci la richiesta',autoRouteNote:'Nodi attivi, capacità del modello e ACU del pool vengono abbinati automaticamente.',advancedOptions:'Preferenze (facoltative)',calculate:'Abbina capacità automaticamente',readyLabel:'Instradamento in tempo reale',describeFirst:'In attesa di una richiesta',routePlaceholder:'Vengono mostrati solo i pool realmente eseguibili ora.'});
Object.assign(i18n['zh-CN'], {safetyCopy:'每次调用都经过额度校验与审计，只能严格使用匹配的模型容量池。',membersUnavailable:'成员邀请和权限隔离尚未上线；当前每个注册账户仅能管理自己的密钥、ACU 和节点。',settingsActualCopy:'已生效：容量池严格隔离、真实用量结算、节点时段与每日上限、贡献者随时暂停。成员预算和通知策略尚未上线。'});
Object.assign(i18n.en, {safetyCopy:'Every call is balance-checked and audited, and can use only the exact matching model pool.',membersUnavailable:'Member invitations and role isolation are not live yet. Each account currently manages only its own keys, ACU, and nodes.',settingsActualCopy:'Live rules: strict pool isolation, actual-usage settlement, node schedules and daily limits, and contributor pause. Member budgets and notifications are not live yet.'});
Object.assign(i18n['zh-TW'], {safetyCopy:'每次呼叫都會檢查額度並稽核，只能使用完全匹配的模型容量池。',membersUnavailable:'成員邀請和權限隔離尚未上線；目前每個帳戶只能管理自己的金鑰、ACU 和節點。',settingsActualCopy:'已生效：容量池嚴格隔離、真實用量結算、節點時段與每日上限、貢獻者暫停。成員預算與通知尚未上線。'});
Object.assign(i18n.ja, {safetyCopy:'各呼び出しは残高確認と監査を受け、完全に一致するモデルプールだけを使用します。',membersUnavailable:'メンバー招待と権限分離は未提供です。現在は各アカウントが自身のキー、ACU、ノードだけを管理します。',settingsActualCopy:'有効なルール：厳密なプール分離、実使用量決済、ノード時間帯と日次上限、提供者の一時停止。メンバー予算と通知は未提供です。'});
Object.assign(i18n.ko, {safetyCopy:'모든 호출은 잔액 확인과 감사를 거치며 정확히 일치하는 모델 풀만 사용합니다.',membersUnavailable:'멤버 초대와 권한 격리는 아직 제공되지 않습니다. 현재 각 계정은 자신의 키, ACU 및 노드만 관리합니다.',settingsActualCopy:'적용 중: 엄격한 풀 격리, 실제 사용량 정산, 노드 시간대와 일일 한도, 기여자 일시 중지. 멤버 예산과 알림은 아직 제공되지 않습니다.'});
Object.assign(i18n.de, {safetyCopy:'Jeder Aufruf wird auf Guthaben geprüft und protokolliert und nutzt nur den exakt passenden Modellpool.',membersUnavailable:'Einladungen und Rollenisolierung sind noch nicht verfügbar. Jedes Konto verwaltet derzeit nur eigene Schlüssel, ACU und Knoten.',settingsActualCopy:'Aktiv: strikte Pooltrennung, Abrechnung realer Nutzung, Knotenzeitfenster und Tageslimits sowie Pause durch Anbieter. Mitgliederbudgets und Benachrichtigungen fehlen noch.'});
Object.assign(i18n.fr, {safetyCopy:'Chaque appel est contrôlé et audité et utilise uniquement le pool de modèle exactement correspondant.',membersUnavailable:'Les invitations et l’isolation des rôles ne sont pas encore disponibles. Chaque compte gère uniquement ses clés, ACU et nœuds.',settingsActualCopy:'Actif : isolation stricte des pools, règlement de l’usage réel, horaires et limites quotidiennes, pause du contributeur. Budgets membres et notifications restent à venir.'});
Object.assign(i18n.es, {safetyCopy:'Cada llamada valida el saldo y queda auditada, usando solo el fondo de modelo exactamente correspondiente.',membersUnavailable:'Las invitaciones y el aislamiento de permisos aún no están disponibles. Cada cuenta solo gestiona sus propias claves, ACU y nodos.',settingsActualCopy:'Activo: aislamiento estricto de fondos, liquidación por uso real, horarios y límites diarios, y pausa del contribuidor. Presupuestos y avisos aún no están disponibles.'});
Object.assign(i18n.pt, {safetyCopy:'Cada chamada verifica saldo e é auditada, usando apenas o pool de modelo exatamente correspondente.',membersUnavailable:'Convites e isolamento de permissões ainda não estão disponíveis. Cada conta gerencia apenas suas próprias chaves, ACU e nós.',settingsActualCopy:'Ativo: isolamento estrito de pools, liquidação por uso real, horários e limites diários, e pausa do contribuidor. Orçamentos e notificações ainda não estão disponíveis.'});
Object.assign(i18n.it, {safetyCopy:'Ogni chiamata verifica il saldo ed è tracciata, usando solo il pool del modello esattamente corrispondente.',membersUnavailable:'Inviti e isolamento dei ruoli non sono ancora disponibili. Ogni account gestisce solo le proprie chiavi, ACU e nodi.',settingsActualCopy:'Attivo: isolamento rigoroso dei pool, saldo sull’uso reale, orari e limiti giornalieri, pausa del contributore. Budget membri e notifiche non sono ancora disponibili.'});
Object.assign(i18n['zh-CN'], {poolCreditBalance:'通用 ACU 余额',insufficientPoolCredits:'通用 ACU 余额不足，请先贡献已验证用量或充值。',routingCopy:'根据实时节点、模型能力和通用 ACU 余额选择可执行路由。',autoRouteNote:'ACU 全平台通用；系统按所选模型汇率计费，并自动匹配可用容量池。'});
Object.assign(i18n['zh-TW'], {poolCreditBalance:'通用 ACU 餘額',insufficientPoolCredits:'通用 ACU 餘額不足，請先貢獻已驗證用量或儲值。',routingCopy:'依據即時節點、模型能力和通用 ACU 餘額選擇可執行路由。',autoRouteNote:'ACU 全平台通用；系統依所選模型匯率計費並自動配對可用容量池。'});
Object.assign(i18n.en, {poolCreditBalance:'Universal ACU balance',insufficientPoolCredits:'Your universal ACU balance is insufficient. Contribute verified usage or add credit first.',routingCopy:'Choose an executable route from live nodes, model capability, and your universal ACU balance.',autoRouteNote:'ACU works across all pools. Each model is charged at its exchange rate and routed to matching capacity.'});
Object.assign(i18n.ja, {poolCreditBalance:'共通 ACU 残高',insufficientPoolCredits:'共通 ACU 残高が不足しています。検証済み利用量を提供するか、チャージしてください。',routingCopy:'稼働ノード、モデル性能、共通 ACU 残高から実行可能な経路を選びます。',autoRouteNote:'ACU は全プール共通です。モデル別レートで課金し、対応する容量へ自動配信します。'});
Object.assign(i18n.ko, {poolCreditBalance:'통합 ACU 잔액',insufficientPoolCredits:'통합 ACU 잔액이 부족합니다. 검증된 사용량을 기여하거나 충전하세요.',routingCopy:'실시간 노드, 모델 성능, 통합 ACU 잔액으로 실행 가능한 경로를 선택합니다.',autoRouteNote:'ACU는 모든 풀에서 공통으로 사용되며 모델별 환율로 과금됩니다.'});
Object.assign(i18n.de, {poolCreditBalance:'Universelles ACU-Guthaben',insufficientPoolCredits:'Das universelle ACU-Guthaben reicht nicht aus. Erst verifizierte Nutzung beitragen oder Guthaben laden.',routingCopy:'Aus aktiven Knoten, Modellleistung und universellem ACU-Guthaben eine ausführbare Route wählen.',autoRouteNote:'ACU gilt poolübergreifend; jedes Modell wird nach seinem Wechselkurs abgerechnet.'});
Object.assign(i18n.fr, {poolCreditBalance:'Solde ACU universel',insufficientPoolCredits:'Le solde ACU universel est insuffisant. Contribuez un usage vérifié ou rechargez.',routingCopy:'Choisit une route exécutable selon les nœuds actifs, le modèle et le solde ACU universel.',autoRouteNote:'Les ACU sont valables dans tous les pools ; chaque modèle est facturé selon son taux.'});
Object.assign(i18n.es, {poolCreditBalance:'Saldo ACU universal',insufficientPoolCredits:'El saldo ACU universal es insuficiente. Aporta uso verificado o recarga.',routingCopy:'Elige una ruta ejecutable según nodos activos, capacidad del modelo y saldo ACU universal.',autoRouteNote:'Los ACU sirven en todos los fondos; cada modelo se cobra según su tasa.'});
Object.assign(i18n.pt, {poolCreditBalance:'Saldo ACU universal',insufficientPoolCredits:'O saldo ACU universal é insuficiente. Contribua uso verificado ou recarregue.',routingCopy:'Escolhe uma rota executável por nós ativos, capacidade do modelo e saldo ACU universal.',autoRouteNote:'ACU vale em todos os pools; cada modelo é cobrado pela sua taxa.'});
Object.assign(i18n.it, {poolCreditBalance:'Saldo ACU universale',insufficientPoolCredits:'Il saldo ACU universale non è sufficiente. Contribuisci utilizzo verificato o ricarica.',routingCopy:'Sceglie una rotta eseguibile da nodi attivi, capacità del modello e saldo ACU universale.',autoRouteNote:'Gli ACU valgono in tutti i pool; ogni modello viene addebitato al proprio tasso.'});
Object.assign(i18n['zh-CN'], {sharedStepTwoCopy:'容量请求严格匹配对应模型池；支付统一使用通用 ACU。',sharedStepThreeCopy:'服务端核验 token 和供应商回执，再按模型汇率扣减通用 ACU。'});
Object.assign(i18n['zh-TW'], {sharedStepTwoCopy:'容量請求嚴格配對對應模型池；支付統一使用通用 ACU。',sharedStepThreeCopy:'服務端核驗 token 和供應商回執，再依模型匯率扣減通用 ACU。'});
Object.assign(i18n.en, {sharedStepTwoCopy:'Capacity routes only to the matching model pool; payment always uses universal ACU.',sharedStepThreeCopy:'The server verifies token usage and provider receipts, then debits universal ACU at the model rate.'});
Object.assign(i18n.ja, {sharedStepTwoCopy:'容量は対応モデルのプールだけに配信し、支払いは共通 ACU を使います。',sharedStepThreeCopy:'token とプロバイダー明細を検証し、モデル別レートで共通 ACU を差し引きます。'});
Object.assign(i18n.ko, {sharedStepTwoCopy:'용량은 일치하는 모델 풀로만 라우팅되며 결제는 통합 ACU를 사용합니다.',sharedStepThreeCopy:'token과 공급자 영수증을 검증한 뒤 모델 환율로 통합 ACU를 차감합니다.'});
Object.assign(i18n.de, {sharedStepTwoCopy:'Kapazität wird nur zum passenden Modellpool geleitet; bezahlt wird mit universellen ACU.',sharedStepThreeCopy:'Token und Anbieterbeleg werden geprüft, dann werden universelle ACU zum Modellkurs abgezogen.'});
Object.assign(i18n.fr, {sharedStepTwoCopy:'La capacité utilise uniquement le pool du modèle correspondant ; le paiement emploie les ACU universels.',sharedStepThreeCopy:'Le serveur vérifie les tokens et le reçu fournisseur, puis débite les ACU universels au taux du modèle.'});
Object.assign(i18n.es, {sharedStepTwoCopy:'La capacidad solo se enruta al fondo del modelo correspondiente; el pago usa ACU universales.',sharedStepThreeCopy:'El servidor verifica tokens y recibos y descuenta ACU universales según la tasa del modelo.'});
Object.assign(i18n.pt, {sharedStepTwoCopy:'A capacidade vai apenas ao pool do modelo correspondente; o pagamento usa ACU universal.',sharedStepThreeCopy:'O servidor verifica tokens e recibos e desconta ACU universal pela taxa do modelo.'});
Object.assign(i18n.it, {sharedStepTwoCopy:'La capacità va solo al pool del modello corrispondente; il pagamento usa ACU universali.',sharedStepThreeCopy:'Il server verifica token e ricevuta, poi addebita ACU universali al tasso del modello.'});
Object.assign(i18n['zh-CN'], {myAcuBalance:'ACU 余额'}); Object.assign(i18n['zh-TW'], {myAcuBalance:'ACU 餘額'}); Object.assign(i18n.en, {myAcuBalance:'ACU balance'}); Object.assign(i18n.ja, {myAcuBalance:'ACU 残高'}); Object.assign(i18n.ko, {myAcuBalance:'ACU 잔액'}); Object.assign(i18n.de, {myAcuBalance:'ACU-Guthaben'}); Object.assign(i18n.fr, {myAcuBalance:'Solde ACU'}); Object.assign(i18n.es, {myAcuBalance:'Saldo ACU'}); Object.assign(i18n.pt, {myAcuBalance:'Saldo ACU'}); Object.assign(i18n.it, {myAcuBalance:'Saldo ACU'});
Object.assign(i18n['zh-CN'], {navLedger:'ACU 账户',usageLedgerLabel:'ACU 账户',ledgerTitle:'把已验证的 Token 使用价值，保存成长期调用权。',ledgerCopy:'ACU 全模型通用、长期有效；每次获得、预占、消费、释放和站内转账都写入只追加账本。',ledgerIntegrity:'服务端账本',localPersistence:'只追加 · 可审计',availableAcu:'可用 ACU 余额',acuAccountCopy:'它不是现金或投资品，只能在 weavetoken 兑换模型推理服务。',durableAcu:'长期有效',universalAcu:'全模型通用',auditableAcu:'逐笔可审计',flowContribute:'真实贡献',flowSettle:'核验结算',flowStore:'存入通用 ACU',flowRedeem:'兑换模型调用',verifiedContribution:'已验证贡献',promotionalAcu:'注册与试用赠送',reservedAcu:'请求预占',acuClosedLoop:'ACU 可在站内账户之间转账，但不可提现、不可转售、不可公开交易；容量仍按模型池独立核验。'});
Object.assign(i18n['zh-TW'], {navLedger:'ACU 帳戶',usageLedgerLabel:'ACU 帳戶',ledgerTitle:'把已驗證的 Token 使用價值保存為長期調用權。',ledgerCopy:'ACU 全模型通用且長期有效；每次獲得、預佔、消費、釋放與站內轉帳都寫入只追加帳本。',ledgerIntegrity:'服務端帳本',localPersistence:'只追加 · 可稽核',availableAcu:'可用 ACU 餘額',acuAccountCopy:'它不是現金或投資品，只能兌換 weavetoken 模型推理服務。',durableAcu:'長期有效',universalAcu:'全模型通用',auditableAcu:'逐筆可稽核',flowContribute:'真實貢獻',flowSettle:'核驗結算',flowStore:'存入通用 ACU',flowRedeem:'兌換模型調用',verifiedContribution:'已驗證貢獻',promotionalAcu:'註冊與試用贈送',reservedAcu:'請求預佔',acuClosedLoop:'ACU 可在站內帳戶之間轉帳，但不可提現、不可轉售、不可公開交易；容量仍按模型池獨立核驗。'});
Object.assign(i18n.en, {navLedger:'ACU account',usageLedgerLabel:'ACU ACCOUNT',ledgerTitle:'Preserve verified token usage as durable inference rights.',ledgerCopy:'ACU works across models and does not expire; every earn, hold, spend, release, and internal transfer is appended to the ledger.',ledgerIntegrity:'Server ledger',localPersistence:'Append-only · auditable',availableAcu:'Available ACU balance',acuAccountCopy:'Not cash or an investment; ACU only redeems weavetoken inference services.',durableAcu:'Durable',universalAcu:'Works across models',auditableAcu:'Auditable entries',flowContribute:'Verified contribution',flowSettle:'Usage settlement',flowStore:'Universal ACU balance',flowRedeem:'Inference redemption',verifiedContribution:'Verified contribution',promotionalAcu:'Signup and trial grants',reservedAcu:'Request holds',acuClosedLoop:'ACU supports internal account transfers only; it cannot be withdrawn, resold, or publicly traded. Capacity remains verified by model pool.'});
Object.assign(i18n.ja, {navLedger:'ACU アカウント',usageLedgerLabel:'ACU アカウント',availableAcu:'利用可能 ACU',durableAcu:'長期有効',universalAcu:'全モデル共通',auditableAcu:'明細監査可能',flowContribute:'実利用の提供',flowSettle:'検証・精算',flowStore:'共通 ACU に保存',flowRedeem:'モデル利用に交換',verifiedContribution:'検証済み提供',promotionalAcu:'登録・試用付与',reservedAcu:'リクエスト予約'});
Object.assign(i18n.ko, {navLedger:'ACU 계정',usageLedgerLabel:'ACU 계정',availableAcu:'사용 가능 ACU',durableAcu:'장기 유효',universalAcu:'모든 모델 공통',auditableAcu:'항목별 감사',flowContribute:'실제 기여',flowSettle:'검증 정산',flowStore:'통합 ACU 저장',flowRedeem:'모델 호출 교환',verifiedContribution:'검증된 기여',promotionalAcu:'가입·체험 지급',reservedAcu:'요청 예약'});
Object.assign(i18n.de, {navLedger:'ACU-Konto',usageLedgerLabel:'ACU-KONTO',availableAcu:'Verfügbares ACU-Guthaben',durableAcu:'Dauerhaft',universalAcu:'Modellübergreifend',auditableAcu:'Einzeln prüfbar',flowContribute:'Verifizierter Beitrag',flowSettle:'Prüfung und Abrechnung',flowStore:'Universelle ACU',flowRedeem:'Modellaufruf',verifiedContribution:'Verifizierte Beiträge',promotionalAcu:'Start- und Testgutschriften',reservedAcu:'Reservierte Anfragen'});
Object.assign(i18n.fr, {navLedger:'Compte ACU',usageLedgerLabel:'COMPTE ACU',availableAcu:'Solde ACU disponible',durableAcu:'Durable',universalAcu:'Tous modèles',auditableAcu:'Chaque écriture auditée',flowContribute:'Contribution vérifiée',flowSettle:'Vérification',flowStore:'Solde ACU universel',flowRedeem:'Appel de modèle',verifiedContribution:'Contribution vérifiée',promotionalAcu:'Crédits inscription et essai',reservedAcu:'Réservations'});
Object.assign(i18n.es, {navLedger:'Cuenta ACU',usageLedgerLabel:'CUENTA ACU',availableAcu:'Saldo ACU disponible',durableAcu:'Duradero',universalAcu:'Todos los modelos',auditableAcu:'Cada asiento auditable',flowContribute:'Contribución verificada',flowSettle:'Verificación',flowStore:'Saldo ACU universal',flowRedeem:'Uso de modelos',verifiedContribution:'Contribución verificada',promotionalAcu:'Bonos de registro y prueba',reservedAcu:'Reservas de solicitudes'});
Object.assign(i18n.pt, {navLedger:'Conta ACU',usageLedgerLabel:'CONTA ACU',availableAcu:'Saldo ACU disponível',durableAcu:'Duradouro',universalAcu:'Todos os modelos',auditableAcu:'Cada lançamento auditável',flowContribute:'Contribuição verificada',flowSettle:'Verificação',flowStore:'Saldo ACU universal',flowRedeem:'Uso de modelos',verifiedContribution:'Contribuição verificada',promotionalAcu:'Bônus de cadastro e teste',reservedAcu:'Reservas de solicitações'});
Object.assign(i18n.it, {navLedger:'Conto ACU',usageLedgerLabel:'CONTO ACU',availableAcu:'Saldo ACU disponibile',durableAcu:'Durevole',universalAcu:'Tutti i modelli',auditableAcu:'Ogni voce verificabile',flowContribute:'Contributo verificato',flowSettle:'Verifica',flowStore:'Saldo ACU universale',flowRedeem:'Uso dei modelli',verifiedContribution:'Contributo verificato',promotionalAcu:'Bonus registrazione e prova',reservedAcu:'Prenotazioni richieste'});
Object.assign(i18n['zh-CN'], {reserveHealthCopy:'通用 ACU 按全网活跃容量计算总体覆盖，同时逐模型池披露可用供给；尚未完成供应商账单自动对账。',promotionCoverage:'赠送 ACU 储备覆盖',companyReserveCopy:'注册赠送先消耗；剩余通用 ACU 负债由公司账户接入的活跃 API 容量承担，并逐模型披露供给。',poolModelHint:'model 填完整容量池 ID；容量严格匹配模型池，支付统一使用通用 ACU。'});
Object.assign(i18n['zh-TW'], {reserveHealthCopy:'通用 ACU 依全網活躍容量計算總體覆蓋，並逐模型池揭露可用供給；尚未完成供應商帳單自動對帳。',promotionCoverage:'贈送 ACU 儲備覆蓋',companyReserveCopy:'註冊贈送優先消耗；剩餘通用 ACU 負債由公司帳戶的活躍 API 容量承擔。',poolModelHint:'model 填完整容量池 ID；容量配對模型池，支付使用通用 ACU。'});
Object.assign(i18n.en, {reserveHealthCopy:'Universal ACU coverage uses all live network capacity while disclosing supply by model pool; automated provider-bill reconciliation is not connected yet.',promotionCoverage:'Promotional ACU reserve coverage',companyReserveCopy:'Signup grants are spent first. Remaining universal ACU liability is backed by live API capacity connected to the company account.',poolModelHint:'Use the full capacity-pool ID as model. Capacity stays model-matched; payment uses universal ACU.'});
Object.assign(i18n.ja, {reserveHealthCopy:'共通 ACU の全体カバー率を全稼働容量で計算し、モデル別供給も開示します。請求書の自動照合は未接続です。',acuClosedLoop:'ACU は全モデル共通で、譲渡・出金不可の永続的な推理利用権です。容量はモデル別に検証します。',poolModelHint:'model には完全な容量プール ID を指定します。支払いは共通 ACU です。'});
Object.assign(i18n.ko, {reserveHealthCopy:'통합 ACU 전체 커버리지는 모든 활성 용량으로 계산하고 모델 풀별 공급을 함께 공개합니다.',acuClosedLoop:'ACU는 모든 모델에서 사용되며 양도·출금할 수 없는 지속형 추론 이용권입니다.',poolModelHint:'model에는 전체 용량 풀 ID를 사용하고 결제는 통합 ACU로 합니다.'});
Object.assign(i18n.de, {reserveHealthCopy:'Die Gesamtdeckung universeller ACU nutzt alle aktiven Kapazitäten und weist das Angebot je Modellpool aus.',acuClosedLoop:'ACU ist ein dauerhaftes, modellübergreifendes, nicht übertragbares und nicht auszahlbares Nutzungsrecht.',poolModelHint:'Als model die vollständige Pool-ID verwenden; bezahlt wird mit universellen ACU.'});
Object.assign(i18n.fr, {reserveHealthCopy:'La couverture globale des ACU universels utilise toute la capacité active et détaille l’offre par pool de modèle.',acuClosedLoop:'ACU est un droit d’inférence durable, tous modèles, non transférable et non encaissable.',poolModelHint:'Utilisez l’ID complet du pool comme model ; le paiement emploie les ACU universels.'});
Object.assign(i18n.es, {reserveHealthCopy:'La cobertura global de ACU universales usa toda la capacidad activa y muestra la oferta por fondo de modelo.',acuClosedLoop:'ACU es un derecho de inferencia duradero, para todos los modelos, no transferible ni canjeable por dinero.',poolModelHint:'Usa el ID completo del fondo como model; el pago usa ACU universales.'});
Object.assign(i18n.pt, {reserveHealthCopy:'A cobertura global do ACU universal usa toda a capacidade ativa e mostra a oferta por pool de modelo.',acuClosedLoop:'ACU é um direito de inferência duradouro, válido em todos os modelos, intransferível e não sacável.',poolModelHint:'Use o ID completo do pool como model; o pagamento usa ACU universal.'});
Object.assign(i18n.it, {reserveHealthCopy:'La copertura globale degli ACU universali usa tutta la capacità attiva e mostra l’offerta per pool di modello.',acuClosedLoop:'ACU è un diritto di inferenza durevole, valido per tutti i modelli, non trasferibile né monetizzabile.',poolModelHint:'Usa l’ID completo del pool come model; il pagamento usa ACU universali.'});

Object.assign(i18n['zh-CN'], {catalogScope:'目录范围',popularModels:'主流模型',allModels:'全部模型',callModel:'调用模型',loadingModels:'正在读取可用容量池…',noCallableModels:'暂无可调用模型',noCallableModelsCopy:'当前没有处于可调度时段的活跃节点。',callablePoolCount:'个当前可调用容量池'});
Object.assign(i18n['zh-TW'], {catalogScope:'目錄範圍',popularModels:'主流模型',allModels:'全部模型',callModel:'呼叫模型',loadingModels:'正在讀取可用容量池…',noCallableModels:'暫無可呼叫模型',noCallableModelsCopy:'目前沒有處於可調度時段的活躍節點。',callablePoolCount:'個目前可呼叫容量池'});
Object.assign(i18n.en, {catalogScope:'Catalog scope',popularModels:'Popular models',allModels:'All models',callModel:'Model to call',loadingModels:'Loading callable pools…',noCallableModels:'No callable models',noCallableModelsCopy:'No active node is currently inside its scheduling window.',callablePoolCount:'callable pools now'});
Object.assign(i18n.ja, {catalogScope:'カタログ範囲',popularModels:'主要モデル',allModels:'すべてのモデル',callModel:'呼び出すモデル',loadingModels:'利用可能なプールを読み込み中…',noCallableModels:'利用可能なモデルなし',noCallableModelsCopy:'現在スケジュール内の稼働ノードがありません。',callablePoolCount:'個の利用可能プール'});
Object.assign(i18n.ko, {catalogScope:'카탈로그 범위',popularModels:'주요 모델',allModels:'전체 모델',callModel:'호출 모델',loadingModels:'사용 가능한 풀 로드 중…',noCallableModels:'호출 가능한 모델 없음',noCallableModelsCopy:'현재 스케줄 시간 내의 활성 노드가 없습니다.',callablePoolCount:'개의 현재 사용 가능한 풀'});
Object.assign(i18n.de, {catalogScope:'Katalogumfang',popularModels:'Beliebte Modelle',allModels:'Alle Modelle',callModel:'Aufrufmodell',loadingModels:'Verfügbare Pools werden geladen…',noCallableModels:'Keine aufrufbaren Modelle',noCallableModelsCopy:'Kein aktiver Knoten befindet sich aktuell im Zeitfenster.',callablePoolCount:'aktuell aufrufbare Pools'});
Object.assign(i18n.fr, {catalogScope:'Portée du catalogue',popularModels:'Modèles populaires',allModels:'Tous les modèles',callModel:'Modèle appelé',loadingModels:'Chargement des pools disponibles…',noCallableModels:'Aucun modèle disponible',noCallableModelsCopy:'Aucun nœud actif n’est actuellement dans sa plage horaire.',callablePoolCount:'pools disponibles maintenant'});
Object.assign(i18n.es, {catalogScope:'Alcance del catálogo',popularModels:'Modelos populares',allModels:'Todos los modelos',callModel:'Modelo a llamar',loadingModels:'Cargando fondos disponibles…',noCallableModels:'No hay modelos disponibles',noCallableModelsCopy:'Ningún nodo activo está ahora dentro de su horario.',callablePoolCount:'fondos disponibles ahora'});
Object.assign(i18n.pt, {catalogScope:'Escopo do catálogo',popularModels:'Modelos populares',allModels:'Todos os modelos',callModel:'Modelo a chamar',loadingModels:'A carregar pools disponíveis…',noCallableModels:'Sem modelos disponíveis',noCallableModelsCopy:'Nenhum nó ativo está agora no horário configurado.',callablePoolCount:'pools disponíveis agora'});
Object.assign(i18n.it, {catalogScope:'Ambito catalogo',popularModels:'Modelli popolari',allModels:'Tutti i modelli',callModel:'Modello da chiamare',loadingModels:'Caricamento pool disponibili…',noCallableModels:'Nessun modello disponibile',noCallableModelsCopy:'Nessun nodo attivo è ora nella fascia programmata.',callablePoolCount:'pool disponibili ora'});
Object.assign(i18n['zh-CN'], {navOverview:'总览',navMembers:'成员与权限',navRouting:'智能路由',navSettings:'规则设置',availableQuota:'共享池可用额度',running:'运行中',howItWorks:'看它怎么运作',modelMix:'模型额度分布',manageModels:'管理模型',recentActivity:'最近活动',viewAll:'查看全部',safety:'安全边界',safetyCopy:'每次调用都经过额度校验与审计，只能严格使用匹配的模型容量池。',noPasswords:'不托管模型账号密码',viewRules:'查看规则设置',complianceTitle:'关于合规使用',routingTitle:'让系统选择最合适的容量池',timeShiftTitle:'时间差调度'});
Object.assign(i18n['zh-CN'], {profileKicker:'个人主页',profileTitle:'账户资料',profileName:'显示名称',profileUid:'公开 UID',profileEmail:'邮箱',profileSave:'保存资料',profileSaved:'资料已保存',profileAvatarTooLarge:'头像图片不能超过 240KB',profileAvatarInvalid:'请选择 PNG、JPG 或 WebP 图片'});

Object.assign(i18n['zh-CN'], {planFreeTier:'Pro 免费 API 额度（真实调用后完整入账）',freeTierHint:'仅限有效 Pro，且供应商明确允许共享的官方免费 API；平台不设固定日限额，仍受供应商和接入者配置的额度约束。只对真实回执按公开模型换算率结算，不预支 ACU。'});
Object.assign(i18n.en, {planFreeTier:'Pro free API quota (full verified rate)',freeTierHint:'Active Pro only. Official free APIs must permit sharing. No fixed platform daily limit. Provider and contributor-configured limits apply. ACU settles at the published model rate only after a verified receipt.'});
Object.assign(i18n['zh-CN'], {navGameLounge:'游戏大厅',gameNetworkKicker:'ACU 游戏清算网络',gameNetworkTitle:'同一个账户，进入三张可审计牌桌。',gameNetworkCopy:'麻将、德州扑克和掼蛋复用当前登录会话与 ACU 余额；好友局输赢直接进入双方账本，并保留交易哈希。',gameNetworkSession:'无需重复登录',gameNetworkAudit:'逐笔审计结算',gameNetworkRooms:'真人好友房',enterGameLounge:'进入游戏大厅'});
Object.assign(i18n.en, {navGameLounge:'Game lounge',gameNetworkKicker:'ACU GAME SETTLEMENT NETWORK',gameNetworkTitle:'One account. Three auditable tables.',gameNetworkCopy:'Mahjong, Texas Hold’em, and Guandan reuse your current session and ACU balance. Private-room results settle directly to both ledgers with a transaction hash.',gameNetworkSession:'No second sign-in',gameNetworkAudit:'Audited settlement',gameNetworkRooms:'Private rooms',enterGameLounge:'Enter game lounge'});
Object.assign(i18n['zh-CN'], {proKicker:'WEAVETOKEN PRO',proTitle:'完整模型，不降级路由。',proCopy:'解锁合规免费额度模型入池；调用严格匹配目标模型，真实回执按公开模型换算率获得完整 ACU。',proBenefitModels:'满血模型池',proBenefitRouting:'严格同模型路由',proBenefitRate:'完整 ACU 换算率',openPro:'立即以 $8 开通 Pro',proActive:'Pro 已生效',proSecureCheckout:'Stripe 安全月付，可随时取消',proLoginFirst:'登录后开通 Pro',proPaymentUnavailable:'支付配置尚未上线',proCheckoutFailed:'无法创建支付页面',proLimitedOffer:'限时优惠 · 立省 60%'});
Object.assign(i18n.en, {proKicker:'WEAVETOKEN PRO',proTitle:'Full models. No silent downgrade.',proCopy:'Unlock compliant free-tier capacity pools, strict target-model routing, and full published ACU rates for verified usage.',proBenefitModels:'Full-capability pools',proBenefitRouting:'Strict model routing',proBenefitRate:'Full verified ACU rate',openPro:'Get Pro for $8 now',proActive:'Pro active',proSecureCheckout:'Secure monthly Stripe billing · cancel anytime',proLoginFirst:'Sign in to get Pro',proPaymentUnavailable:'Payments are not configured',proCheckoutFailed:'Unable to create checkout',proLimitedOffer:'LIMITED OFFER · SAVE 60%'});
Object.assign(i18n.en, {
  proDetailsTitle: 'Pro benefits and settlement details',
  proDetailsEligibility: 'Active Pro members can submit official free API capacity that the provider explicitly permits sharing. Capacity joins the pool after review.',
  proDetailsRouting: 'Requests use the selected model. If that model has no available capacity, the request returns an availability error.',
  proDetailsSettlement: 'ACU settles at the published rate after model and usage verification. No ACU is issued in advance. Provider quotas and rate limits apply.',
  proDetailsBilling: 'The promotional price is $8 per month. Stripe billing will renew monthly and can be canceled anytime. Online checkout is currently unavailable.'
});
Object.assign(i18n['zh-CN'], {authEmailCode:'邮箱验证码',authCodeSent:'验证码已发送到你的邮箱，10 分钟内有效。收不到时请检查垃圾邮件。',authCodeHelp:'填写邮箱和密码后，点击获取邮箱验证码。',authSendCode:'获取邮箱验证码',authResendCode:'重新发送验证码',authCodeRequired:'请输入邮件里的 6 位验证码',authVerifyRegister:'验证并注册',authVerifyCode:'验证并登录'});
Object.assign(i18n.en, {authEmailCode:'Email verification code',authCodeSent:'Check your inbox or spam folder. The code expires in 10 minutes.',authCodeHelp:'Enter your email and password to request a code by email.',authSendCode:'Get email code',authResendCode:'Resend code',authCodeRequired:'Enter the six-digit code from your email',authVerifyRegister:'Verify and register',authVerifyCode:'Verify and sign in'});
let currentLocale = 'zh-CN';
const translate = (key, fallback = key) => i18n[currentLocale]?.[key] ?? i18n['zh-CN']?.[key] ?? i18n.en?.[key] ?? fallback;
const translatedText = (key, fallback) => translate(key, fallback || key);

function applyLanguage(locale) {
  currentLocale = i18n[locale] ? locale : 'zh-CN';
  document.documentElement.lang = currentLocale;
  document.title = translate('pageTitle');
  document.querySelectorAll('[data-i18n]').forEach((node) => { node.textContent = translatedText(node.dataset.i18n, node.textContent); });
  document.querySelectorAll('[data-i18n-html]').forEach((node) => { node.innerHTML = translatedText(node.dataset.i18nHtml, node.innerHTML); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => { node.placeholder = translatedText(node.dataset.i18nPlaceholder, node.placeholder); });
  document.querySelector('#mobile-menu-toggle')?.setAttribute('aria-label', translate(document.body.classList.contains('nav-open') ? 'closeNavigation' : 'openNavigation'));
  document.querySelector('#nav-scrim')?.setAttribute('aria-label', translate('closeNavigation'));
  document.querySelectorAll('[data-auth-close]').forEach((node) => node.setAttribute('aria-label', currentLocale === 'en' ? 'Close' : '关闭'));
  if (languageSelect) languageSelect.value = currentLocale;
  const preferenceLanguage = document.querySelector('#preferences-language');
  if (preferenceLanguage) preferenceLanguage.value = currentLocale;
  storage?.setItem('quota-language', currentLocale);
  if (currentLocale.startsWith('zh') || currentLocale === 'en') storage?.setItem('mj-lang-v2', currentLocale === 'en' ? 'en' : 'zh');
  const activeLabel = document.querySelector('.nav-item.active [data-i18n]');
  if (activeLabel) document.querySelector('.breadcrumb strong').textContent = activeLabel.textContent;
  if (qualityOutput) qualityOutput.textContent = [translate('qualitySave'), translate('qualityBalanced'), translate('qualityHigh')][Number(qualityRange.value) - 1];
  if (typeof routeWasCalculated !== 'undefined' && routeWasCalculated) renderRouteResult(false);
  if (typeof activeModalType !== 'undefined' && activeModalType) syncModalCopy(activeModalType);
  if (typeof receiptEntries !== 'undefined') renderContributionState();
  if (typeof ledgerEntries !== 'undefined') renderLedgerState();
  if (typeof syncContributionPlan === 'function' && contributionPlan) syncContributionPlan();
  if (typeof renderAuthState === 'function') renderAuthState();
  if (typeof renderAccessKeys === 'function') renderAccessKeys();
  if (typeof renderLiveCapacity === 'function') renderLiveCapacity();
  if (typeof renderReserveHealth === 'function') renderReserveHealth();
  if (typeof renderRateBoard === 'function') renderRateBoard();
  if (typeof renderConsumerModels === 'function') renderConsumerModels();
  if (typeof updateTimezonePreview === 'function') updateTimezonePreview();
  if (typeof renderCompanyOverview === 'function') renderCompanyOverview();
  syncThemeControls();
}

const themeModes = ['system', 'light', 'dark'];
const themeIcons = { system: 'monitor', light: 'sun', dark: 'moon' };
const themeKeys = { system: 'themeSystem', light: 'themeLight', dark: 'themeDark' };
const colorSchemeQuery = window.matchMedia?.('(prefers-color-scheme: light)');

function resolvedTheme(mode) {
  return mode === 'system' ? (colorSchemeQuery?.matches ? 'light' : 'dark') : mode;
}

function syncThemeControls() {
  const mode = document.documentElement.dataset.themeMode || 'system';
  const label = translate(themeKeys[mode]);
  if (themeToggle) {
    themeToggle.innerHTML = `<i data-lucide="${themeIcons[mode]}" aria-hidden="true"></i><span data-theme-label>${label}</span>`;
    themeToggle.setAttribute('aria-label', `${translate('appearance')} · ${label}`);
    themeToggle.title = label;
  }
  document.querySelectorAll('[data-theme-option]').forEach((button) => {
    const active = button.dataset.themeOption === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  window.lucide?.createIcons();
}

Object.assign(i18n['zh-CN'], {gameNetworkTitle:'好朋友，开一局。',brandInsight:'每一份贡献，都有依据。',brandInsightCopy:'连接授权算力，记录真实用量。',authBrandTitle:'好想法，从这里继续。',authBrandCopy:'模型、算力与 ACU，共用一个账户。'});
Object.assign(i18n['zh-TW'], {gameNetworkTitle:'好朋友，開一局。',brandInsight:'每一份貢獻，都有依據。',brandInsightCopy:'連接授權算力，記錄真實用量。',authBrandTitle:'好想法，從這裡繼續。',authBrandCopy:'模型、算力與 ACU，共用一個帳戶。'});
Object.assign(i18n.en, {gameNetworkTitle:'Good friends. Great games.',brandInsight:'Every contribution has a record.',brandInsightCopy:'Connect authorized capacity. Track real usage.',authBrandTitle:'Pick up your next great idea.',authBrandCopy:'One account for models, compute and ACU.'});

Object.assign(i18n['zh-CN'], {"contributeTitle":"把授权容量，接入真实请求。","browsePools": "查看共享池", "authorizedCapacity": "授权容量", "windowLimits": "窗口与上限", "realRequests": "真实请求", "strictModel": "严格同模型", "verifiedReceipt": "验证回执", "appendOnlyLedger": "只追加账本", "myAcuAccount": "我的 ACU", "availableQuota": "今日可调度", "utilization": "本周利用率", "accountReadHint": "登录后读取真实余额与预占，未读取时不显示模拟余额。", "loginReadLedger": "登录查看账本", "openLedger": "查看账本", "capacitySnapshot": "容量快照", "activeNodes": "活跃节点", "lastSync": "最后同步", "modelsAndCapacity": "模型与容量", "browseModels": "浏览模型与储备", "gamePreviewCopy": "麻将、德州扑克、掼蛋。单机练习不动 ACU，好友房复用平台账户。", "ledgerV2Title": "保存每一份已验证贡献。", "findCapacityPool": "查找容量池", "searchPoolLabel": "搜索模型 / 完整池 ID", "searchPoolPlaceholder": "输入模型名称或容量池 ID", "noPoolMatches": "没有匹配的容量池，请调整搜索条件。", "accountModelGroup": "账户与模型", "authorizationGroup": "授权与加密托管", "scheduleGroup": "调度窗口与上限", "submissionGroup": "保存与开始调度", "settingsV2Title": "让工作台，适合你的节奏。", "languageAndSound": "语言与声音", "interfaceLanguage": "界面语言", "gameVoice": "游戏语音", "voiceFull": "语音播报与音效", "voiceSfx": "仅音效", "voiceOff": "关闭声音", "motionPreference": "动态效果", "motionSystem": "跟随设备设置", "motionReduce": "减少动态", "preferencesShared": "平台与游戏共用这些偏好；声音设置不影响牌局规则。", "activeServiceRules": "已生效的服务端规则", "strictIsolation": "严格隔离", "strictIsolationCopy": "供应商 / 模型 / 套餐独立容量池", "realUsage": "真实用量", "realUsageCopy": "只有核验完成的请求才入账", "windowLimitsCopy": "按贡献者时区和每日上限调度", "pauseAnytime": "随时暂停", "pauseAnytimeCopy": "贡献者可暂停新请求调度", "authBrandV2Copy": "登录你的模型、算力与 ACU 工作空间。游戏与平台共用一个账户。", "oneIdentityCopy": "无需另一套密码，无需另一份余额。", "brandInsight": "每一次贡献，都有依据。", "gameNetworkCopy": "麻将、德州扑克和掼蛋复用当前账户与 ACU 账本；真实结算需先完成安全托管，单机练习不会动用 ACU。"});
Object.assign(i18n.en, {"browsePools": "Explore shared pools", "authorizedCapacity": "Authorized capacity", "windowLimits": "Windows and limits", "realRequests": "Real requests", "strictModel": "Exact model routing", "verifiedReceipt": "Verified receipts", "appendOnlyLedger": "Append-only ledger", "myAcuAccount": "My ACU", "availableQuota": "Available today", "utilization": "Period utilization", "accountReadHint": "Sign in to read your real balance and reservations. Unavailable balances stay unknown.", "loginReadLedger": "Sign in to view ledger", "openLedger": "View ledger", "capacitySnapshot": "Capacity snapshot", "activeNodes": "Active nodes", "lastSync": "Last sync", "modelsAndCapacity": "Models and capacity", "browseModels": "Explore models and reserves", "gamePreviewCopy": "Mahjong, Texas Hold’em and Guandan. Practice uses no ACU. Private rooms share your platform account.", "ledgerV2Title": "Keep every verified contribution.", "findCapacityPool": "Find capacity pools", "searchPoolLabel": "Model / full pool ID", "searchPoolPlaceholder": "Search a model or capacity pool ID", "noPoolMatches": "No matching pools. Try another search.", "accountModelGroup": "Account and model", "authorizationGroup": "Authorization and encrypted storage", "scheduleGroup": "Schedule and limits", "submissionGroup": "Save and start routing", "settingsV2Title": "A workspace at your pace.", "languageAndSound": "Language and sound", "interfaceLanguage": "Interface language", "gameVoice": "Game audio", "voiceFull": "Voice and sound effects", "voiceSfx": "Sound effects only", "voiceOff": "Mute", "motionPreference": "Motion", "motionSystem": "Follow device settings", "motionReduce": "Reduce motion", "preferencesShared": "The platform and games share these preferences. Audio settings do not change game rules.", "activeServiceRules": "Active server rules", "strictIsolation": "Strict isolation", "strictIsolationCopy": "Separate pools per provider, model and plan", "realUsage": "Real usage", "realUsageCopy": "Only verified completed requests earn credit", "windowLimitsCopy": "Contributor time zones and daily limits", "pauseAnytime": "Pause anytime", "pauseAnytimeCopy": "Contributors can pause new requests", "authBrandV2Copy": "Your workspace for models, compute and ACU. One account for the platform and games.", "oneIdentityCopy": "One identity. One balance.", "brandInsight": "Every contribution has a record.", "gameNetworkCopy": "All three games share your identity and ACU ledger. Real settlement requires secure escrow; practice does not move ACU."});
Object.assign(i18n['zh-TW'], {"browsePools": "查看共享池", "authorizedCapacity": "授权容量", "windowLimits": "窗口与上限", "realRequests": "真实请求", "strictModel": "严格同模型", "verifiedReceipt": "验证回执", "appendOnlyLedger": "只追加账本", "myAcuAccount": "我的 ACU", "availableQuota": "今日可调度", "utilization": "本周利用率", "accountReadHint": "登录后读取真实余额与预占，未读取时不显示模拟余额。", "loginReadLedger": "登录查看账本", "openLedger": "查看账本", "capacitySnapshot": "容量快照", "activeNodes": "活跃节点", "lastSync": "最后同步", "modelsAndCapacity": "模型与容量", "browseModels": "浏览模型与储备", "gamePreviewCopy": "麻将、德州扑克、掼蛋。单机练习不动 ACU，好友房复用平台账户。", "ledgerV2Title": "保存每一份已验证贡献。", "findCapacityPool": "查找容量池", "searchPoolLabel": "搜索模型 / 完整池 ID", "searchPoolPlaceholder": "输入模型名称或容量池 ID", "noPoolMatches": "没有匹配的容量池，请调整搜索条件。", "accountModelGroup": "账户与模型", "authorizationGroup": "授权与加密托管", "scheduleGroup": "调度窗口与上限", "submissionGroup": "保存与开始调度", "settingsV2Title": "让工作台，适合你的节奏。", "languageAndSound": "语言与声音", "interfaceLanguage": "界面语言", "gameVoice": "游戏语音", "voiceFull": "语音播报与音效", "voiceSfx": "仅音效", "voiceOff": "关闭声音", "motionPreference": "动态效果", "motionSystem": "跟随设备设置", "motionReduce": "减少动态", "preferencesShared": "平台与游戏共用这些偏好；声音设置不影响牌局规则。", "activeServiceRules": "已生效的服务端规则", "strictIsolation": "严格隔离", "strictIsolationCopy": "供应商 / 模型 / 套餐独立容量池", "realUsage": "真实用量", "realUsageCopy": "只有核验完成的请求才入账", "windowLimitsCopy": "按贡献者时区和每日上限调度", "pauseAnytime": "随时暂停", "pauseAnytimeCopy": "贡献者可暂停新请求调度", "authBrandV2Copy": "登录你的模型、算力与 ACU 工作空间。游戏与平台共用一个账户。", "oneIdentityCopy": "无需另一套密码，无需另一份余额。", "brandInsight": "每一次贡献，都有依据。", "gameNetworkCopy": "麻将、德州扑克和掼蛋复用当前账户与 ACU 账本；真实结算需先完成安全托管，单机练习不会动用 ACU。"});

Object.assign(i18n['zh-CN'], {poolV2Title:'为每个模型，保留清晰边界。',routingTitle:'让请求，找到正确的容量池。',routingCopy:'生成独立使用者 API。请求严格匹配模型容量池，记录真实用量与 ACU 消耗。',openNavigation:'打开导航',closeNavigation:'关闭导航'});
Object.assign(i18n.en, {poolV2Title:'Clear boundaries for every model.',routingTitle:'Route each request to the right pool.',routingCopy:'Create your own API key. Requests match exact model pools, with real usage and ACU consumption recorded.',openNavigation:'Open navigation',closeNavigation:'Close navigation'});

if (localPreviewMode) {
  Object.assign(i18n['zh-CN'], {serverAccountNote:'本地测试账户仅保存在本机，与游戏共用会话。请勿使用正式密码或 API 密钥。', authSessionCopy:'本地账户会话已连接', realService:'本地联调版本'});
  Object.assign(i18n.en, {serverAccountNote:'Local test accounts stay on this computer and share the game session. Use test passwords and keys only.', authSessionCopy:'Local account session connected', realService:'Local preview'});
}

Object.assign(i18n['zh-CN'], {authCopy:'注册已开放。登录和注册均使用密码及邮箱验证码。'});
Object.assign(i18n.en, {authCopy:'Registration is open. Sign-in and registration use a password and an email code.'});
function applyTheme(mode, notify = false) {
  const safeMode = themeModes.includes(mode) ? mode : 'system';
  const effective = resolvedTheme(safeMode);
  document.documentElement.dataset.themeMode = safeMode;
  document.documentElement.dataset.theme = effective;
  themeMeta?.setAttribute('content', effective === 'light' ? '#F2F4F8' : '#101C30');
  storage?.setItem('capacitymesh:theme', safeMode);
  syncThemeControls();
  if (notify) showToast(translate('themeChanged'));
}

themeToggle?.addEventListener('click', () => {
  const current = document.documentElement.dataset.themeMode || 'system';
  applyTheme(themeModes[(themeModes.indexOf(current) + 1) % themeModes.length], true);
});

document.querySelectorAll('[data-theme-option]').forEach((button) => {
  button.addEventListener('click', () => applyTheme(button.dataset.themeOption, true));
});

colorSchemeQuery?.addEventListener?.('change', () => {
  if (document.documentElement.dataset.themeMode === 'system') applyTheme('system');
});

window.addEventListener('storage', (event) => {
  if (event.key === 'capacitymesh:theme') applyTheme(event.newValue || 'system');
  if (event.key === 'quota-language' && event.newValue && event.newValue !== currentLocale) applyLanguage(event.newValue);
});

const routeModels = [
  { name: 'Qwen3-Flash', provider: 'Alibaba Cloud', icon: 'Q', kind: 'model-gemini', quality: 1 },
  { name: 'MiMo-V2.5', provider: 'Xiaomi MiMo', icon: 'M', kind: 'model-gpt', quality: 2 },
  { name: 'Gemini 1.5 Flash', provider: 'Google', icon: '✦', kind: 'model-gemini', quality: 1 },
  { name: 'GPT-4o mini', provider: 'OpenAI', icon: 'O', kind: 'model-gpt', quality: 2 },
  { name: 'Qwen3-Max', provider: 'Alibaba Cloud', icon: 'Q', kind: 'model-claude', quality: 3 },
  { name: 'MiMo-V2.5-Pro', provider: 'Xiaomi MiMo', icon: 'M', kind: 'model-claude', quality: 3 },
  { name: 'Claude 3.5 Sonnet', provider: 'Anthropic', icon: 'A', kind: 'model-claude', quality: 3 },
  { name: 'GPT-4o', provider: 'OpenAI', icon: 'O', kind: 'model-gpt', quality: 3 }
];

const popularCatalogModels = new Set([
  'Qwen3 Coder Plus', 'Qwen3-Max', 'Claude Sonnet 4.6', 'Claude Opus 4.6', 'Command A', 'Command R+',
  'DeepSeek V4 Flash', 'DeepSeek V4 Pro', 'Gemini 3.8 Flash', 'Gemini 3.1 Pro Preview',
  'MiniMax M2.7', 'MiniMax M2.7 Highspeed', 'Mistral Large 3', 'Mistral Small 4', 'Kimi K2.7 Code', 'Kimi K2.6', 'Kimi K3',
  'GPT-5.6 Luna', 'GPT-5.6 Sol', 'Doubao Seed 2.1 Pro', 'Doubao Seed 2.1 Turbo',
  'MiMo-V2.5', 'MiMo-V2.5-Pro', 'GLM-5 Turbo', 'GLM-5.2', 'Grok 4.5', 'Grok Build 0.1',
  'GPT Image 1', 'DALL·E 3', 'Imagen 4', 'Imagen 4 Ultra', 'Qwen Image', 'Wan 2.2 Image',
  'Stable Image Ultra', 'Midjourney V7', 'Veo 3', 'Sora 2', 'Wan 2.2 Video', 'Seedance 2.0 Pro',
  'Kling 2.5 Turbo', 'Gen-4 Turbo', 'Ray 2', 'Hailuo 02'
]);

const taskProfiles = {
  chat: { labelKey: 'taskChat', maxTokens: 512, minQuality: 1 },
  code: { labelKey: 'taskCode', maxTokens: 2048, minQuality: 2 },
  long: { labelKey: 'taskLong', maxTokens: 2048, minQuality: 2 },
  batch: { labelKey: 'taskBatch', maxTokens: 2048, minQuality: 1 }
};

settingInputs.forEach((input) => {
  const saved = storage?.getItem(`quota-setting:${input.dataset.setting}`);
  if (saved != null) input.checked = saved === 'true';
  input.addEventListener('change', () => {
    storage?.setItem(`quota-setting:${input.dataset.setting}`, String(input.checked));
    showToast(translate(input.checked ? 'settingOn' : 'settingOff'));
  });
});

languageSelect?.addEventListener('change', () => applyLanguage(languageSelect.value));

let activeModalType = null;

function syncModalCopy() {
  modalKicker.textContent = translate('howItWorks');
  modalTitle.textContent = translate('modalHowTitle');
  modalCopy.textContent = translate('modalHowCopy');
  modalSuccessTitle.textContent = translate('flowTitle');
  modalSuccessCopy.textContent = translate('flowCopy');
  modalSuccessButton.textContent = translate('startUsing');
}

function openModal(type) {
  activeModalType = type;
  syncModalCopy(type);
  modalBackdrop.hidden = false;
  document.body.style.overflow = 'hidden';
  window.lucide?.createIcons();
}

function closeModal() {
  modalBackdrop.hidden = true;
  document.body.style.overflow = '';
  activeModalType = null;
}

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-open-modal]');
  if (trigger) openModal(trigger.dataset.openModal);
  if (event.target.closest('[data-close-modal]')) closeModal();
  if (event.target === modalBackdrop) closeModal();

  const target = event.target.closest('[data-view-target]');
  if (target) { event.preventDefault(); setView(target.dataset.viewTarget); }

  const nav = event.target.closest('.nav-item[data-view]');
  if (nav) { event.preventDefault(); setView(nav.dataset.view); }

  if (event.target.closest('[data-pay-route]')) settleRoute();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && modalBackdrop && !modalBackdrop.hidden) closeModal();
});

qualityRange?.addEventListener('input', () => {
  qualityOutput.textContent = [translate('qualitySave'), translate('qualityBalanced'), translate('qualityHigh')][Number(qualityRange.value) - 1];
});

let routeWasCalculated = false;
let pendingRouteSpend = null;

function renderRouteResult(notify = true) {
  const task = taskProfiles[document.querySelector('#task-type').value];
  const promptBytes = new TextEncoder().encode(routePrompt?.value.trim() || '').length;
  const estimatedTokens = task.maxTokens + promptBytes + 4096;
  const quality = Number(qualityRange.value);
  const preferredProvider = document.querySelector('#route-provider')?.value || 'auto';
  const candidates = Array.from(availablePools.values())
    .filter((pool) => pool.available_nodes > 0 && (preferredProvider === 'auto' || pool.provider === preferredProvider))
    .map((pool) => ({ pool, ...(routeModels.find((model) => model.name === pool.model && model.provider === pool.provider) || { name: pool.model, provider: pool.provider, icon: pool.model.slice(0, 1).toUpperCase(), kind: 'model-gpt', quality: 2 }) }))
    .filter((choice) => choice.quality >= Math.max(task.minQuality, quality - 1));
  const ranked = candidates.sort((a, b) => {
    const aRequired = Math.ceil(estimatedTokens * (contributionWeights[a.name] || 1));
    const bRequired = Math.ceil(estimatedTokens * (contributionWeights[b.name] || 1));
    const aReady = a.pool.balance >= aRequired ? 0 : 1;
    const bReady = b.pool.balance >= bRequired ? 0 : 1;
    return aReady - bReady || Math.abs(a.quality - quality) - Math.abs(b.quality - quality) || b.pool.available_tokens - a.pool.available_tokens;
  });
  const choice = ranked[0];
  if (!choice) {
    pendingRouteSpend = null;
    routeResult.classList.add('has-result');
    routeResult.innerHTML = `<div class="result-placeholder"><div class="result-orbit"><i data-lucide="circle-off"></i></div><h3>${translate('noRouteAvailable')}</h3><p>${translate('noLivePools')}</p></div>`;
    window.lucide?.createIcons();
    routeWasCalculated = true;
    if (notify) showToast(translate('noRouteAvailable'));
    return;
  }
  const acuRequired = Math.ceil(estimatedTokens * (contributionWeights[choice.name] || 1));
  const matchedPool = choice.pool.id;
  const universalAcuBalance = Number(choice.pool.balance || 0);
  const executable = universalAcuBalance >= acuRequired;
  pendingRouteSpend = { pool: matchedPool, provider: choice.provider, model: choice.name, tokens: estimatedTokens, maxTokens: task.maxTokens, credits: acuRequired };
  routeResult.classList.add('has-result');
  const qualityLabel = [translate('qualitySave'), translate('qualityBalanced'), translate('qualityHigh')][quality - 1];
  routeResult.innerHTML = `<div class="route-output"><div class="route-output-head"><div><p class="section-kicker">${translate('recommendedRoute')}</p><h3>${translate(task.labelKey)}</h3></div><span class="route-score">${choice.pool.available_nodes} ${translate('liveNodes')}</span></div><div class="route-model"><div class="model-icon ${choice.kind}">${choice.icon}</div><div class="route-model-copy"><strong>${choice.name}</strong><span>${choice.provider} · ${translate('remainingQuota')} ${formatTokens(choice.pool.available_tokens)} token</span><small>${translate('matchedPool')} · ${matchedPool}</small></div><div class="route-cost"><strong>${acuRequired.toLocaleString(currentLocale)}</strong><span>ACU</span></div></div><div class="route-reasons"><span><i data-lucide="check"></i>${translate('meetsQuality')} · ${qualityLabel}</span><span><i data-lucide="gauge"></i>${translate('estimatedUse')} ${estimatedTokens.toLocaleString(currentLocale)} token</span></div><div class="route-saving">${translate('realQuoteBasis')}</div><div class="route-payment"><span>${translate('creditsRequired')} <strong>${acuRequired.toLocaleString(currentLocale)} ACU</strong><small>${translate('poolCreditBalance')} · ${universalAcuBalance.toLocaleString(currentLocale)} ACU</small></span><button class="button button-accent" data-pay-route ${executable ? '' : 'disabled'}><i data-lucide="play"></i>${translate('payWithCredits')}</button></div></div>`;
  window.lucide?.createIcons();
  routeWasCalculated = true;
  if (notify) showToast(translate('routeGenerated'));
}

routerButton?.addEventListener('click', () => renderRouteResult(true));

const contributionModels = {
  'Alibaba Cloud': ['Qwen3.8 Max', 'Qwen3.8 Flash', 'Qwen3.7 Plus', 'Qwen3.7 Flash', 'Qwen3.6 Plus', 'Qwen3.5 Plus', 'Qwen3 Coder Plus', 'Qwen3-Max', 'Qwen3-Flash'],
  'Xiaomi MiMo': ['MiMo-V2.5-Pro', 'MiMo-V2.5'],
  Google: ['Gemini 3.8 Flash', 'Gemini 3.7 Flash', 'Gemini 3.6 Flash', 'Gemini 3.5 Flash', 'Gemini 3.5 Flash-Lite', 'Gemini 3.1 Pro Preview', 'Gemini 2.5 Pro', 'Gemini 2.5 Flash', 'Gemini 2.5 Flash-Lite', 'Gemini 1.5 Flash'],
  Anthropic: ['Claude Fable 5.1', 'Claude Opus 5', 'Claude Sonnet 5', 'Claude Opus 4.6', 'Claude Sonnet 4.6', 'Claude Haiku 4.5', 'Claude 3.5 Sonnet'],
  Mistral: ['Mistral Medium 3.5', 'Mistral Large 3', 'Mistral Small 4', 'Ministral 3 14B', 'Ministral 3 8B', 'Ministral 3 3B', 'Mistral Large'],
  Cohere: ['Command A+', 'Command A', 'Command A Reasoning', 'Command R7B', 'Command R+', 'Command R'],
  OpenAI: ['GPT-4.1', 'GPT-4.1 mini', 'GPT-4.1 nano', 'GPT-4o', 'GPT-4o mini', 'o3', 'o3-mini']
};
let hostedModelCatalog = {};
function syncContributionProviders() {
  if (!contributionProvider) return;
  const providers = Object.keys(hostedModelCatalog || {}).length ? Object.keys(hostedModelCatalog) : Object.keys(contributionModels);
  if (!providers.length) return;
  const selected = contributionProvider.value;
  contributionProvider.replaceChildren(...providers.map(provider => new Option(provider, provider)));
  contributionProvider.value = providers.includes(selected) ? selected : providers[0];
}
const contributionPlans = {
  'Alibaba Cloud': ['prepaid', 'billing', 'reserved'],
  'Xiaomi MiMo': ['prepaid', 'billing'],
  Google: ['prepaid', 'billing', 'reserved'],
  Anthropic: ['billing', 'reserved'],
  Mistral: ['billing', 'reserved'],
  Cohere: ['billing', 'reserved'],
  OpenAI: ['prepaid', 'billing', 'reserved', 'partner'],
  DeepSeek: ['prepaid', 'billing', 'reserved'],
  MiniMax: ['prepaid', 'billing', 'reserved'],
  xAI: ['prepaid', 'billing', 'reserved'],
  'Zhipu AI': ['prepaid', 'billing', 'reserved'],
  'Moonshot AI': ['prepaid', 'billing', 'reserved'],
  'Volcano Ark': ['prepaid', 'billing', 'reserved'],
  'Baidu AI Cloud': ['prepaid', 'billing', 'reserved'],
  'Tencent Hunyuan': ['prepaid', 'billing', 'reserved'],
  '01.AI': ['prepaid', 'billing', 'reserved'],
  'Baichuan AI': ['prepaid', 'billing', 'reserved'],
  Perplexity: ['prepaid', 'billing', 'reserved'],
  Groq: ['prepaid', 'billing', 'reserved']
};
const contributionPlan = document.querySelector('#contribution-plan');
const contributionSharingMode = document.querySelector('#contribution-sharing-mode');
const contributionOwner = document.querySelector('#contribution-owner');
const contributionPlanHint = document.querySelector('#contribution-plan-hint');
const contributionReference = document.querySelector('#contribution-reference');
const contributionScope = document.querySelector('#contribution-scope');
const contributionPoolId = document.querySelector('#contribution-pool-id');
const contributionEligibility = document.querySelector('#contribution-eligibility');
const eligibilityTitle = document.querySelector('#eligibility-title');
const eligibilityCopy = document.querySelector('#eligibility-copy');
const contributionSubmitCopy = document.querySelector('#contribution-submit-copy');
const contributionKeyNote = document.querySelector('#contribution-key-note');
const poolKey = (provider, model, plan) => `${String(provider).toLowerCase().replace(/\s+/g, '-')}/${String(model).toLowerCase().replace(/\s+/g, '-')}/${plan}`;
const currentContributionIsRestricted = () => false;
const currentContributionIsAuthorized = () => contributionPlan?.value === 'authorized-plan';
const slugPart = (value, fallback) => String(value || fallback)
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 24) || fallback;
function defaultCapacityReference() {
  const provider = slugPart(contributionProvider?.value, 'provider');
  const plan = slugPart(contributionPlan?.value, 'capacity');
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `cm-${provider}-${plan}-${date}`.slice(0, 64);
}
function referenceLooksLikeAccount(value) {
  const reference = String(value || '').trim();
  if (!reference) return true;
  const normalized = reference.toLowerCase();
  const accountValues = [
    currentUser?.email,
    currentUser?.phone,
    currentUser?.uid,
    currentUser?.id,
    currentUser?.display_name
  ].map((item) => String(item || '').trim().toLowerCase()).filter(Boolean);
  if (accountValues.includes(normalized)) return true;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reference)) return true;
  if (/^\+?\d[\d\s().-]{7,}$/.test(reference)) return true;
  return false;
}
function syncDefaultCapacityReference({ force = false } = {}) {
  if (!contributionReference) return '';
  const safeDefault = defaultCapacityReference();
  if (force || referenceLooksLikeAccount(contributionReference.value)) {
    contributionReference.value = safeDefault;
  }
  return contributionReference.value.trim() || safeDefault;
}
function syncContributionScope() {
  if (!contributionScope) return;
  const previous = contributionScope.value;
  const wasRestricted = contributionEligibility?.dataset.state === 'restricted';
  const restricted = currentContributionIsRestricted();
  const isPersonal = contributionOwner?.value === 'personal';
  const scopes = restricted
    ? [['private', 'scopePrivate']]
    : isPersonal
      ? [['network', 'scopeNetwork'], ['private', 'scopePrivate']]
      : [['workspace', 'scopeWorkspace']];
  contributionScope.innerHTML = scopes.map(([value, key]) => `<option value="${value}">${translate(key)}</option>`).join('');
  contributionScope.value = !restricted && isPersonal && wasRestricted ? 'network' : scopes.some(([value]) => value === previous) ? previous : scopes[0][0];
  if (contributionEligibility) contributionEligibility.dataset.state = restricted ? 'restricted' : 'eligible';
  if (eligibilityTitle) eligibilityTitle.textContent = translate(restricted ? 'personalPlanRestricted' : 'networkEligible');
  if (eligibilityCopy) eligibilityCopy.textContent = translate(restricted ? 'personalPlanRestrictedCopy' : 'networkEligibleCopy');
  if (contributionSubmitCopy) contributionSubmitCopy.textContent = translate('hostCredential');
  if (contributionKeyNote) contributionKeyNote.textContent = translate('encryptedKeyNote');
  if (simulateUsageButton) simulateUsageButton.disabled = !contributionReady || restricted;
}
function syncContributionPlan() {
  document.querySelector('#mimo-region-field')?.toggleAttribute('hidden', contributionProvider?.value !== 'Xiaomi MiMo');
  if (!contributionPlan || !contributionModel) return;
  syncContributionModelHint();
  const current = contributionPlan.value;
  const isPersonal = contributionOwner?.value === 'personal';
  const basePlans = contributionPlans[contributionProvider.value] || ['billing', 'reserved'];
  const supportsTokenPlan = ['Alibaba Cloud', 'Xiaomi MiMo'].includes(contributionProvider.value);
  const plans = isPersonal
    ? [...basePlans.filter((type) => ['prepaid', 'billing'].includes(type)), 'personal-plan', 'authorized-plan']
    : [...basePlans, ...(supportsTokenPlan ? ['team-plan'] : [])];
  plans.push('free-tier');
  const labels = { prepaid: 'planPrepaid', billing: 'planBilling', reserved: 'planReserved', partner: 'planPartner', 'personal-plan': 'planPersonalSubscription', 'authorized-plan': 'planAuthorizedSubscription', 'team-plan': 'planTeamSubscription', 'free-tier': 'planFreeTier' };
  contributionPlan.innerHTML = plans.map((type) => `<option value="${type}">${translate(labels[type])}</option>`).join('');
  contributionPlan.value = plans.includes(current) ? current : plans[0];
  if (contributionApiKey) {
    contributionApiKey.disabled = false;
    contributionApiKey.placeholder = translate('providerApiKeyPlaceholder');
  }
  if (contributionPlanHint) contributionPlanHint.textContent = translate(current === 'free-tier' ? 'freeTierHint' : currentContributionIsAuthorized() ? 'authorizedSubscriptionHint' : isPersonal ? 'personalApiHint' : contributionProvider.value === 'Xiaomi MiMo' ? 'providerNoteMimo' : contributionProvider.value === 'Alibaba Cloud' ? 'providerNoteAlibaba' : 'planHint');
  syncContributionScope();
  if (contributionPoolId) contributionPoolId.textContent = poolKey(contributionProvider.value, contributionModel.value, contributionPlan.value);
}
function syncScheduleFields() {
  const custom = document.querySelector('#contribution-window')?.value === 'custom';
  const fields = document.querySelector('#schedule-fields');
  if (fields) fields.hidden = !custom;
}
let contributionWeights = {};
const ledgerStorageKey = 'capacitymesh:ledger-v1';
const legacyLedgerStorageKey = 'quota-commons:ledger-v1';
const defaultLedgerState = { node: { ready: false, owner: 'personal', provider: 'Alibaba Cloud', model: 'Qwen3-Max', plan: 'prepaid', reference: '', scope: 'network', license: 'personal-api', eligibleForClearing: true, window: 'custom', cap: 5, command: '尚未托管 API 容量' }, entries: [] };
let ledgerState = (() => {
  try {
    if (productionMode) return structuredClone(defaultLedgerState);
    const saved = JSON.parse(storage?.getItem(ledgerStorageKey) || storage?.getItem(legacyLedgerStorageKey) || 'null');
    if (saved?.node && Array.isArray(saved?.entries)) {
      saved.node.command = String(saved.node.command || defaultLedgerState.node.command).replace('quota-commons-agent', 'capacitymesh-agent');
      return saved;
    }
    return structuredClone(defaultLedgerState);
  } catch { return structuredClone(defaultLedgerState); }
})();
let contributionReady = ledgerState.node.ready;
let contributionTokens = 0;
let contributionCredits = 0;
const ledgerEntries = ledgerState.entries;
let serverLedgerSummary = null;
let receiptEntries = ledgerEntries.filter((entry) => entry.type === 'credit');

function ledgerTotals() {
  if (productionMode && serverLedgerSummary) return serverLedgerSummary;
  const earned = ledgerEntries.filter((entry) => entry.type === 'credit').reduce((sum, entry) => sum + entry.credits, 0);
  const spent = ledgerEntries.filter((entry) => entry.type === 'debit').reduce((sum, entry) => sum + entry.credits, 0);
  return { earned, verified_earned: earned, promotional: 0, transferred_out: 0, transferred_in: 0, spent, reserved: 0, balance: earned - spent };
}

function persistLedger() {
  ledgerState.node.ready = contributionReady;
  ledgerState.entries = ledgerEntries;
  if (productionMode) return;
  storage?.setItem(ledgerStorageKey, JSON.stringify(ledgerState));
}

function formatCompactAmount(value) {
  return new Intl.NumberFormat(currentLocale, { notation: 'compact', maximumFractionDigits: 2 }).format(Number(value) || 0);
}

function formatTokens(value) {
  return formatCompactAmount(Math.max(0, Number(value) || 0));
}

function renderReserveHealth() {
  const pools = reserveHealth?.pools || [];
  const summary = reserveHealth?.summary || {};
  if (reserveHealthTime) reserveHealthTime.textContent = reserveHealth?.as_of
    ? new Intl.DateTimeFormat(currentLocale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(reserveHealth.as_of * 1000))
    : '—';
  if (reserveOutstanding) reserveOutstanding.textContent = pools.length ? `${formatTokens(summary.outstanding_acu)} ACU` : '—';
  if (reserveRedeemable) reserveRedeemable.textContent = summary.redeemable_acu == null ? '未核验' : `${formatTokens(summary.redeemable_acu)} ACU`;
  if (reserveVerified) reserveVerified.textContent = pools.length ? `${formatTokens(summary.verified_earned_acu)} ACU` : '—';
  if (reservePromotional) reservePromotional.textContent = pools.length ? `${formatTokens(summary.promotional_issued_acu)} ACU` : '—';
  if (!reservePoolTable) return;
  reservePoolTable.replaceChildren();
  if (!pools.length) {
    const empty = document.createElement('div');
    empty.className = 'reserve-health-empty';
    empty.textContent = translate('noReserveData');
    reservePoolTable.append(empty);
    return;
  }
  pools.forEach((pool) => {
    const row = document.createElement('div');
    row.className = 'reserve-pool-row';
    const identity = document.createElement('div');
    const name = document.createElement('strong');
    const id = document.createElement('small');
    name.textContent = `${pool.model || pool.id} · ${pool.provider || '—'}`;
    id.textContent = pool.id;
    identity.append(name, id);
    const stat = (label, value) => {
      const cell = document.createElement('div'); cell.className = 'reserve-pool-stat';
      const key = document.createElement('span'); key.textContent = label;
      const amount = document.createElement('b'); amount.textContent = value;
      cell.append(key, amount); return cell;
    };
    row.append(
      identity,
      stat(translate('activeReserve'), pool.redeemable_acu == null ? '未核验' : `${formatTokens(pool.redeemable_acu)} ACU`),
      stat(translate('verifiedContribution'), `${formatTokens(pool.verified_earned_acu)} ACU`),
      stat(translate('liveNodes'), String(pool.available_nodes || 0))
    );
    reservePoolTable.append(row);
  });
}

Object.assign(i18n['zh-CN'], {catalogExternalReference:'参考 · 未接入',catalogPriceWithSource:'价格参考（见来源）',catalogSynced:'目录同步',catalogStale:'上次成功同步',catalogEstimate:'参考估算'});
Object.assign(i18n.en, {catalogExternalReference:'Reference · not connected',catalogPriceWithSource:'Price reference (see source)',catalogSynced:'Catalog synced',catalogStale:'Last successful sync',catalogEstimate:'Reference estimate'});
function externalConversionRates() {
  return modelCatalog.filter(rate => rate.price_source === 'openrouter_route' && Number.isFinite(rate.reference_acu_per_thousand))
    .map(rate => ({...rate, conversionKey: 'reference:' + rate.provider + ':' + rate.api_model}));
}

Object.assign(i18n['zh-CN'], {catalogRouterAvailable:'可用 OpenRouter 密钥试跑',modelTrialTitle:'用自己的 OpenRouter 密钥试跑模型',modelTrialSend:'发送一次试跑',modelTrialNotice:'点击试跑会把密钥和测试内容发给 OpenRouter，可能消耗你在 OpenRouter 的余额。密钥不保存，试跑不扣 ACU，也不计入共享池贡献。'});
Object.assign(i18n.en, {catalogRouterAvailable:'Test with an OpenRouter key',modelTrialTitle:'Test a model with your OpenRouter key',modelTrialSend:'Run one test',modelTrialNotice:'Your key and prompt are sent to OpenRouter and may use your OpenRouter balance. The key is not saved. Tests do not spend ACU or contribute to the shared pool.'});
Object.assign(i18n['zh-CN'], {modelTrialFreeOnly:'只显示免费反代模型'});
Object.assign(i18n.en, {modelTrialFreeOnly:'Show only free routed models'});
const trialFreeOnly = document.querySelector('#model-trial-free-only');
trialFreeOnly?.addEventListener('change', renderModelTrial);
const trialPanel = document.querySelector('#model-trial-panel');
const trialSelect = document.querySelector('#model-trial-select');
const trialKey = document.querySelector('#model-trial-key');
const trialPrompt = document.querySelector('#model-trial-prompt');
const trialResult = document.querySelector('#model-trial-result');
function renderModelTrial() {
  if (!trialPanel || !trialSelect) return;
  const routes = new Map(modelCatalog.filter(row => row.route_model &&
    (!trialFreeOnly?.checked || (row.route_model.endsWith(':free') &&
      row.input_price_per_million === 0 && row.output_price_per_million === 0))).map(row => [row.route_model,row.model]));
  const selected = trialSelect.value;
  trialPanel.hidden = !modelCatalog.some(row => row.route_model);
  trialSelect.disabled = !routes.size;
  trialPanel.querySelector('button[type="submit"]').disabled = !routes.size;
  trialSelect.replaceChildren(...Array.from(routes, ([id, name]) => new Option(name + ' · ' + id, id)));
  if (routes.has(selected)) trialSelect.value = selected;
  if (!routes.size) trialSelect.add(new Option('—'));
}
document.querySelector('#model-trial-form')?.addEventListener('submit', async event => {
  event.preventDefault();
  const key = trialKey.value.trim();
  trialKey.value = '';
  if (!currentUser) return openAuth();
  const button = event.currentTarget.querySelector('button[type="submit"]');
  if (button.disabled) return;
  button.disabled = true;
  trialResult.hidden = false;
  trialResult.textContent = '…';
  try {
    const result = await apiRequest('/api/models/trial', {method:'POST',body:JSON.stringify({key,freeOnly:trialFreeOnly?.checked === true,model:trialSelect.value,prompt:trialPrompt.value.trim()})});
    trialResult.textContent = result.model + '\nToken ↑ ' + (result.usage.input ?? '—') + ' / ↓ ' + (result.usage.output ?? '—') + '\n\n' + result.text;
  } catch (error) { trialResult.textContent = error.message; }
  finally { button.disabled = false; }
});

function renderRateBoard() {
  renderModelTrial();
  if (rateVersion) {
    const sync = rateMetadata?.live_sync;
    rateVersion.textContent = sync?.synced_at
      ? translate(sync.status === 'stale' ? 'catalogStale' : 'catalogSynced') + ' · ' + new Date(sync.synced_at * 1000).toLocaleString(currentLocale)
      : rateMetadata?.version ? 'v' + rateMetadata.version : '—';
  }
  if (rateModelSelect) {
    const selected = rateModelSelect.value;
    rateModelSelect.replaceChildren();
    const conversionRates = [
      ...externalConversionRates(),
      ...modelRates.map((rate) => ({ ...rate, conversionKey: `text:${rate.provider}:${rate.model}` })),
      ...mediaRates.map((rate) => ({ ...rate, conversionKey: `${rate.modality}:${rate.provider}:${rate.model}` }))
    ];
    conversionRates.forEach((rate) => {
      const option = document.createElement('option');
      option.value = rate.conversionKey;
      const suffix = rate.modality && rate.modality !== 'text' ? ` · ${rate.modality === 'video' ? '视频/秒' : '图片/张'}` : ' · token';
      option.textContent = `${rate.provider} · ${rate.model}${suffix}` + (rate.price_source ? ' · ' + translate('catalogEstimate') : '');
      rateModelSelect.append(option);
    });
    if (conversionRates.some((rate) => rate.conversionKey === selected)) rateModelSelect.value = selected;
  }
  if (rateProviderFilter) {
    const selectedProvider = rateProviderFilter.value || 'all';
    const providers = [...new Set([...modelCatalog, ...mediaRates].map((item) => item.provider))].sort();
    rateProviderFilter.replaceChildren();
    const all = document.createElement('option'); all.value = 'all'; all.textContent = translate('allProviders'); rateProviderFilter.append(all);
    providers.forEach((provider) => { const option = document.createElement('option'); option.value = provider; option.textContent = provider; rateProviderFilter.append(option); });
    if (selectedProvider === 'all' || providers.includes(selectedProvider)) rateProviderFilter.value = selectedProvider;
  }
  if (rateTable) {
    rateTable.replaceChildren();
    const selectedProvider = rateProviderFilter?.value || 'all';
    const selectedScope = rateCatalogScope?.value || 'popular';
    const mediaCatalog = mediaRates.map((item) => ({
      ...item,
      status: 'pending',
      reference_acu_per_unit: item.acu_per_unit
    }));
    const visibleCatalog = [...modelCatalog, ...mediaCatalog].filter((item) =>
      (selectedProvider === 'all' || item.provider === selectedProvider)
      && (selectedScope === 'all' || item.price_source === 'openrouter_route' || popularCatalogModels.has(item.model))
    );
    if (rateCatalogCount) rateCatalogCount.textContent = `${visibleCatalog.length} ${translate('catalogCount')}`;
    if (!visibleCatalog.length) {
      const empty = document.createElement('div'); empty.className = 'reserve-health-empty'; empty.textContent = translate('rateUnavailable'); rateTable.append(empty);
    } else {
      const metricLabels = [translate('catalogPriceWithSource'), translate('catalogReferenceRate')];
      const header = document.createElement('div'); header.className = 'rate-row is-head';
      [translate('rateModel'), ...metricLabels].forEach((label) => {
        const cell = document.createElement('span'); cell.textContent = label; header.append(cell);
      });
      rateTable.append(header);
      visibleCatalog.forEach((rate) => {
        const row = document.createElement('div'); row.className = 'rate-row';
        const identity = document.createElement('div');
        const model = document.createElement('strong'); model.textContent = rate.model;
        const mediaLabel = rate.modality && rate.modality !== 'text' ? ` · ${rate.modality === 'video' ? '视频' : '图片'}` : '';
        const provider = document.createElement('a'); provider.className = 'rate-source'; provider.href = rate.source_url || '#'; provider.target = '_blank'; provider.rel = 'noopener noreferrer'; provider.textContent = `${rate.provider} · ${rate.api_model}${mediaLabel} ↗`;
        const badge = document.createElement('em'); badge.className = `rate-status ${rate.status}`; badge.textContent = translate(rate.route_model ? 'catalogRouterAvailable' : rate.price_source ? 'catalogExternalReference' : rate.status === 'integrated' ? 'catalogIntegrated' : 'catalogPending');
        identity.append(model, provider, badge);
        const hasPrice = rate.input_price_per_million !== null && rate.output_price_per_million !== null;
        const price = rate.modality && rate.modality !== 'text'
          ? translate(rate.unit === 'second' ? 'mediaUnitSecond' : 'mediaUnitImage')
          : hasPrice
          ? `${rate.currency} ${Number(rate.input_price_per_million).toLocaleString(currentLocale)} ↑ / ${Number(rate.output_price_per_million).toLocaleString(currentLocale)} ↓`
          : translate('priceUnavailable');
        const referenceValue = rate.modality && rate.modality !== 'text' ? rate.reference_acu_per_unit : rate.reference_acu_per_thousand;
        const reference = referenceValue === null || referenceValue === undefined
          ? '—'
          : rate.modality && rate.modality !== 'text'
            ? `${Number(referenceValue).toLocaleString(currentLocale)} ACU / ${rate.unit === 'second' ? '秒' : '张'}`
            : `${Number(referenceValue).toLocaleString(currentLocale)} ACU / 1000 token`;
        const values = [price, reference];
        row.append(identity);
        values.forEach((value, index) => { const cell = document.createElement('b'); cell.dataset.label = metricLabels[index]; cell.textContent = value; row.append(cell); });
        rateTable.append(row);
      });
    }
  }
  if (planCatalogElement) {
    planCatalogElement.replaceChildren();
    if (planCatalogCount) planCatalogCount.textContent = `${planCatalog.length} ${translate('planCount')}`;
    planCatalog.forEach((plan) => {
      const card = document.createElement('article'); card.className = `plan-card ${plan.eligibility}`;
      const head = document.createElement('div'); head.className = 'plan-card-head';
      const title = document.createElement('div');
      const provider = document.createElement('small'); provider.textContent = plan.provider;
      const name = document.createElement('strong'); name.textContent = plan.plan;
      title.append(provider, name);
      const status = document.createElement('span'); status.className = 'plan-eligibility';
      status.textContent = translate(plan.eligibility === 'restricted' ? 'planRestricted' : plan.eligibility === 'contract' ? 'planContract' : 'planReview');
      head.append(title, status);
      const periodKey = plan.period === 'month' ? 'perMonth' : plan.period === 'day' ? 'perDay' : plan.period === '1000_points' ? 'perPoints' : 'payg';
      const price = plan.price === null ? translate(periodKey) : `${plan.currency} ${Number(plan.price).toLocaleString(currentLocale)} · ${translate(periodKey)}`;
      const facts = document.createElement('dl');
      [[translate('planPrice'), price], [translate('planQuota'), plan.quota], [translate('planModels'), plan.models], [translate('planCredential'), plan.credential]].forEach(([label, value]) => {
        const item = document.createElement('div'); const key = document.createElement('dt'); const detail = document.createElement('dd');
        key.textContent = label; detail.textContent = value; item.append(key, detail); facts.append(item);
      });
      const source = document.createElement('a'); source.href = plan.source_url; source.target = '_blank'; source.rel = 'noopener noreferrer'; source.textContent = `${plan.provider} ↗`;
      card.append(head, facts, source); planCatalogElement.append(card);
    });
  }
  updateRateConversion();
}

rateProviderFilter?.addEventListener('change', renderRateBoard);
rateCatalogScope?.addEventListener('change', renderRateBoard);

function updateConsumerApiExample() {
  if (!consumerApiExample) return;
  const pool = consumerModelSelect?.value || 'MODEL_POOL_ID';
  const publicOrigin = location.protocol === 'http:' || location.protocol === 'https:' ? location.origin : 'https://你的正式域名';
  const baseUrl = `${publicOrigin}/v1`;
  const baseElement = document.querySelector('.api-endpoint code');
  if (baseElement) baseElement.textContent = baseUrl;
  const message = currentLocale === 'en' ? 'Hello' : '你好';
  const anthropic = document.querySelector('#consumer-api-format')?.value === 'anthropic';
  const body = {model:pool,messages:[{role:'user',content:message}],max_tokens:512,stream:false};
  consumerApiExample.textContent = [
    `curl ${baseUrl}/${anthropic ? 'messages' : 'chat/completions'} \\`,
    anthropic ? '  -H "x-api-key: cm_YOUR_KEY" \\' : '  -H "Authorization: Bearer cm_YOUR_KEY" \\',
    ...(anthropic ? ['  -H "anthropic-version: 2023-06-01" \\'] : []),
    '  -H "Content-Type: application/json" \\',
    `  -d '${JSON.stringify(body)}'`
  ].join('\n');
}

document.querySelector('#consumer-api-format')?.addEventListener('change', updateConsumerApiExample);

function renderConsumerModels() {
  if (!consumerModelSelect) return;
  const selected = consumerModelSelect.value;
  const pools = Array.from(availablePools.values())
    .filter((pool) => Number(pool.available_nodes || 0) > 0)
    .sort((a, b) => `${a.provider}/${a.model}`.localeCompare(`${b.provider}/${b.model}`));
  consumerModelSelect.replaceChildren();
  pools.forEach((pool) => {
    const option = document.createElement('option');
    option.value = pool.id;
    option.textContent = `${pool.provider} · ${pool.model} · ${formatTokens(pool.available_tokens)} token`;
    consumerModelSelect.append(option);
  });
  if (pools.some((pool) => pool.id === selected)) consumerModelSelect.value = selected;
  if (!pools.length) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = translate('noCallableModels');
    consumerModelSelect.append(option);
  }
  consumerModelSelect.disabled = !pools.length;
  if (consumerModelStatus) consumerModelStatus.textContent = pools.length
    ? `${pools.length} ${translate('callablePoolCount')}`
    : translate('noCallableModelsCopy');
  updateConsumerApiExample();
}

consumerModelSelect?.addEventListener('change', updateConsumerApiExample);

function updateRateConversion() {
  if (!rateConversionOutput) return;
  const selected = rateModelSelect?.value || '';
  const amount = Math.max(0, Math.floor(Number(rateTokenInput?.value) || 0));
  const textRate = modelRates.map((rate) => ({ ...rate, conversionKey: `text:${rate.provider}:${rate.model}` })).find((item) => item.conversionKey === selected || item.model === selected);
  const mediaRate = mediaRates.map((rate) => ({ ...rate, conversionKey: `${rate.modality}:${rate.provider}:${rate.model}` })).find((item) => item.conversionKey === selected);
  const reference = externalConversionRates().find(rate => rate.conversionKey === selected);
  if (reference && amount > 0) {
    rateConversionOutput.textContent = translate('catalogEstimate') + ' · ' + Math.ceil(amount * reference.reference_acu_per_thousand / 1000).toLocaleString(currentLocale) + ' ACU';
    return;
  }
  if (textRate && amount > 0) {
    rateConversionOutput.textContent = `${Math.ceil(amount * textRate.acu_per_basis / textRate.token_basis).toLocaleString(currentLocale)} ACU`;
    return;
  }
  if (mediaRate && amount > 0) {
    const unitLabel = mediaRate.unit === 'second' ? '秒' : '张';
    rateConversionOutput.textContent = `${amount.toLocaleString(currentLocale)} ${unitLabel} = ${Math.ceil(amount * mediaRate.acu_per_unit).toLocaleString(currentLocale)} ACU`;
    return;
  }
  rateConversionOutput.textContent = '—';
}

rateTokenInput?.addEventListener('input', updateRateConversion);
rateModelSelect?.addEventListener('change', updateRateConversion);

function renderCompanyOverview() {
  const isOwner = currentUser?.role === 'platform_owner';
  if (membersNavLabel) {
    membersNavLabel.dataset.i18n = isOwner ? 'companyConsole' : 'navMembers';
    membersNavLabel.textContent = translate(isOwner ? 'companyConsole' : 'navMembers');
  }
  if (companyViewKicker) {
    companyViewKicker.dataset.i18n = isOwner ? 'companyGovernance' : 'membersLabel';
    companyViewKicker.textContent = translate(isOwner ? 'companyGovernance' : 'membersLabel');
  }
  if (companyViewTitle) {
    companyViewTitle.dataset.i18n = isOwner ? 'companyConsole' : 'navMembers';
    companyViewTitle.textContent = translate(isOwner ? 'companyConsole' : 'navMembers');
  }
  if (memberAccessCopy) memberAccessCopy.hidden = isOwner;
  if (ownerRoleBadge) ownerRoleBadge.hidden = !isOwner;
  if (companyDashboard) companyDashboard.hidden = !isOwner;
  if (!isOwner || !companyOverview) return;
  const pools = companyOverview.pools || [];
  const total = (field) => pools.reduce((sum, pool) => sum + Number(pool[field] || 0), 0);
  if (companyOwnerEmail) companyOwnerEmail.textContent = companyOverview.owner_email;
  if (companyUserCount) companyUserCount.textContent = Number(companyOverview.counts?.users || 0).toLocaleString(currentLocale);
  if (companyReserveTotal) companyReserveTotal.textContent = '未核验';
  if (companyPromoLiability) companyPromoLiability.textContent = `${formatTokens(total('promotional_outstanding_acu'))} ACU`;
  if (companyNodeCount) companyNodeCount.textContent = Number(companyOverview.counts?.active_nodes || 0).toLocaleString(currentLocale);
  if (companyOverviewTime) companyOverviewTime.textContent = new Intl.DateTimeFormat(currentLocale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(companyOverview.as_of * 1000));
  if (!companyPoolTable) return;
  companyPoolTable.replaceChildren();
  if (!pools.length) {
    const empty = document.createElement('div'); empty.className = 'reserve-health-empty'; empty.textContent = translate('noCompanyPools'); companyPoolTable.append(empty); return;
  }
  pools.forEach((pool) => {
    const row = document.createElement('div'); row.className = 'company-pool-row';
    const identity = document.createElement('div');
    const name = document.createElement('strong'); name.textContent = pool.model ? `${pool.model} · ${pool.provider}` : pool.id;
    const id = document.createElement('small'); id.textContent = pool.id; identity.append(name, id);
    const stat = (label, value) => {
      const cell = document.createElement('div'); cell.className = 'company-pool-stat';
      const key = document.createElement('span'); key.textContent = label;
      const amount = document.createElement('b'); amount.textContent = value; cell.append(key, amount); return cell;
    };
    const coverage = pool.coverage_bps === null ? '—' : `${(Number(pool.coverage_bps) / 100).toLocaleString(currentLocale, { maximumFractionDigits: 2 })}%`;
    row.append(identity,
      stat(translate('companyReserve'), pool.company_redeemable_acu == null ? '未核验' : `${formatTokens(pool.company_redeemable_acu)} ACU`),
      stat(translate('promoOutstanding'), `${formatTokens(pool.promotional_outstanding_acu)} ACU`),
      stat(translate('treasuryBalance'), `${formatTokens(pool.treasury_acu)} ACU`),
      stat(translate('coverageRatio'), coverage));
    companyPoolTable.append(row);
  });
}

function renderPoolBrowser() {
  const result = document.querySelector('#pool-browser-results');
  const providerSelect = document.querySelector('#pool-provider-filter');
  const search = document.querySelector('#pool-search');
  if (!result || !providerSelect || !search) return;
  const selected = providerSelect.value;
  const pools = Array.from(availablePools.values());
  providerSelect.replaceChildren();
  const all = document.createElement('option'); all.value = 'all'; all.textContent = translate('allProviders'); providerSelect.append(all);
  [...new Set(pools.map((pool) => pool.provider))].sort().forEach((provider) => {
    const option = document.createElement('option'); option.value = provider; option.textContent = provider; providerSelect.append(option);
  });
  if ([...providerSelect.options].some((option) => option.value === selected)) providerSelect.value = selected;
  const query = search.value.trim().toLowerCase();
  const matches = pools.filter((pool) => (providerSelect.value === 'all' || pool.provider === providerSelect.value) && `${pool.id} ${pool.model} ${pool.provider}`.toLowerCase().includes(query));
  result.replaceChildren();
  if (!matches.length) {
    const empty = document.createElement('p'); empty.className = 'live-empty'; empty.textContent = translate(pools.length ? 'noPoolMatches' : 'noLivePools'); result.append(empty);
  }
  matches.forEach((pool) => {
    const row = document.createElement('div'); row.className = 'pool-browser-row';
    const name = document.createElement('strong'); name.textContent = `${pool.model} · ${pool.id}`;
    const provider = document.createElement('span'); provider.textContent = pool.provider;
    const capacity = document.createElement('span'); capacity.textContent = `${formatTokens(pool.available_tokens)} token`;
    row.append(name, provider, capacity); result.append(row);
  });
}
document.querySelector('#pool-search')?.addEventListener('input', renderPoolBrowser);
document.querySelector('#pool-provider-filter')?.addEventListener('change', renderPoolBrowser);

let publicCapacitySnapshot;
fetch('/api/capacity-summary').then(response => response.ok ? response.json() : null).then(snapshot => {
  if (!snapshot) return;
  publicCapacitySnapshot = snapshot;
  renderLiveCapacity();
}).catch(() => {});

function renderLiveCapacity() {
  renderPoolBrowser();
  const pools = Array.from(availablePools.values());
  const emptyText = publicCapacitySnapshot?.pools ? (currentLocale === 'en' ? 'Sign in to view available pools' : '登录后查看可用容量池') : publicCapacitySnapshot ? translate('noLivePools') : (currentLocale === 'en' ? 'Capacity status unavailable' : '容量状态待同步');
  const available = pools.reduce((sum, pool) => sum + Number(pool.available_tokens || 0), 0);
  const used = pools.reduce((sum, pool) => sum + Number(pool.used_tokens || 0), 0);
  const daily = pools.reduce((sum, pool) => sum + Number(pool.daily_capacity || 0), 0);
  const nodes = pools.reduce((sum, pool) => sum + Number(pool.available_nodes || 0), 0);
  const utilization = daily > 0 ? Math.min(100, Math.round(used / daily * 100)) : 0;
  if (overviewCapacityValue) {
    overviewCapacityValue.replaceChildren(document.createTextNode(pools.length ? formatTokens(available) : '—'));
    const unit = document.createElement('span'); unit.textContent = 'token'; overviewCapacityValue.append(unit);
  }
  if (overviewCapacityMeta) overviewCapacityMeta.textContent = pools.length ? `${pools.length} ${translate('livePools')} · ${nodes} ${translate('liveNodes')}` : emptyText;
  if (overviewNodeCount) overviewNodeCount.textContent = pools.length ? String(nodes) : '—';
  if (overviewUsedTokens) overviewUsedTokens.textContent = pools.length ? formatTokens(used) : '—';
  if (overviewTotalCapacity) overviewTotalCapacity.textContent = pools.length ? formatTokens(daily) : '—';
  if (overviewLastSynced) overviewLastSynced.textContent = pools.length ? translate('syncedNow') : '—';
  if (overviewUtilization) {
    overviewUtilization.style.setProperty('--value', utilization);
    const value = overviewUtilization.querySelector('strong'); if (value) value.textContent = pools.length ? String(utilization) : '—';
  }
  if (overviewUtilizationCopy) overviewUtilizationCopy.textContent = pools.length ? `${translate('dailyCapacity')} ${formatTokens(daily)} token` : '—';
  if (overviewUsedLegend) overviewUsedLegend.textContent = pools.length ? formatTokens(used) : '—';
  if (overviewAvailableLegend) overviewAvailableLegend.textContent = pools.length ? formatTokens(available) : '—';
  if (reserveRemainingValue) reserveRemainingValue.textContent = pools.length ? `${formatTokens(available)} token` : '—';
  if (reserveMeterFill) reserveMeterFill.style.width = daily > 0 ? `${Math.min(100, available / daily * 100)}%` : '0';
  if (overviewModelGrid) {
    overviewModelGrid.replaceChildren();
    if (!pools.length) {
      const empty = document.createElement('div'); empty.className = 'live-empty'; empty.textContent = emptyText; overviewModelGrid.append(empty);
    }
    pools.forEach((pool) => {
      const meta = routeModels.find((model) => model.name === pool.model && model.provider === pool.provider) || { icon: pool.model.slice(0, 1).toUpperCase(), kind: 'model-gpt' };
      const percent = pool.daily_capacity > 0 ? Math.min(100, Math.round(pool.used_tokens / pool.daily_capacity * 100)) : 0;
      const card = document.createElement('article'); card.className = `model-card ${meta.kind}`;
      card.innerHTML = `<div class="model-card-head"><div class="model-icon">${meta.icon}</div><div><strong>${pool.model}</strong><span>${pool.provider} · ${pool.plan}</span></div></div><div class="model-amount"><strong>${formatTokens(pool.available_tokens)}</strong><span>${translate('availableTokens')}</span></div><div class="progress-track"><span style="width:${percent}%"></span></div><div class="model-meta"><span>${translate('used')} ${percent}%</span><span>${pool.available_nodes}/${pool.total_nodes} ${translate('liveNodes')}</span></div>`;
      overviewModelGrid.append(card);
    });
  }
  if (timeShiftLiveList) {
    timeShiftLiveList.replaceChildren();
    if (!hostedCredentials.length) {
      const empty = document.createElement('div'); empty.className = 'live-empty'; empty.textContent = emptyText; timeShiftLiveList.append(empty);
    }
    hostedCredentials.forEach((credential) => {
      const row = document.createElement('div'); row.className = 'live-schedule-row';
      const start = `${String(Math.floor(credential.window_start / 60)).padStart(2, '0')}:${String(credential.window_start % 60).padStart(2, '0')}`;
      const end = `${String(Math.floor(credential.window_end / 60)).padStart(2, '0')}:${String(credential.window_end % 60).padStart(2, '0')}`;
      const schedule = credential.window_start === credential.window_end ? translate('scheduleAllDay') : `${translate('scheduleWindow')} ${start}–${end}`;
      const zone = credential.timezone_name || `UTC${credential.timezone_offset >= 0 ? '+' : ''}${credential.timezone_offset / 60}`;
      row.innerHTML = `<div><strong>${credential.model} · ${credential.provider}</strong><small>${schedule} · ${zone}</small></div><span>${formatTokens(credential.used_tokens)}/${formatTokens(credential.daily_cap)} token</span>`;
      timeShiftLiveList.append(row);
    });
  }
  if (!pools.length && publicCapacitySnapshot) {
    const snapshot = publicCapacitySnapshot;
    const capacity = snapshot.has_unlimited ? (currentLocale === 'en' ? 'No platform limit' : '平台不限额') : formatTokens(snapshot.available_tokens);
    if (overviewCapacityValue) overviewCapacityValue.textContent = capacity;
    if (overviewNodeCount) overviewNodeCount.textContent = String(snapshot.available_nodes);
    if (overviewCapacityMeta) overviewCapacityMeta.textContent = snapshot.pools
      ? `${snapshot.pools} ${translate('livePools')} · ${snapshot.available_nodes} ${translate('liveNodes')}`
      : emptyText;
    if (overviewLastSynced) overviewLastSynced.textContent = new Date(snapshot.as_of * 1000).toLocaleTimeString(currentLocale);
  }

}

async function syncServerState() {
  if (!productionMode || !currentUser) return;
  // 迁移期间，尚未接入的容量接口不能挡住已验证的账户账本。
  const optional = async (path) => {
    try { return await apiRequest(path); }
    catch (error) { if (error.code === 'MIGRATION_PENDING') return {}; throw error; }
  };
  const [ledger, credentials, keys, pools, health, admin, rates] = await Promise.all([
    apiRequest('/api/ledger'), optional('/api/credentials'), optional('/api/access-keys'), optional('/api/pools'), optional('/api/reserve-health'),
    currentUser.role === 'platform_owner' ? optional('/api/admin/overview') : Promise.resolve(null), optional('/api/rates')
  ]);
  ledgerEntries.splice(0, ledgerEntries.length, ...ledger.entries
    .filter((entry) => ['credit', 'pilot_credit', 'signup_grant', 'debit', 'transfer_in', 'transfer_out', 'operations_in', 'operations_out', 'operations_budget'].includes(entry.kind))
    .map((entry) => ({
      id: entry.id,
      kind: entry.kind,
      type: ['debit', 'transfer_out', 'operations_out'].includes(entry.kind) ? 'debit' : 'credit',
      pool: entry.pool,
      provider: entry.pool.split('/')[0],
      model: entry.pool.split('/')[1] || '未知模型',
      inputTokens: Number(entry.input_tokens || 0),
      outputTokens: Number(entry.output_tokens || 0),
      tokens: Number(entry.tokens || 0),
      credits: Math.abs(Number(entry.credits || 0)),
      transferId: entry.transfer_id || '',
      transferMemo: entry.transfer_memo || '',
      transferHash: entry.transfer_hash || '',
      transferPreviousHash: entry.transfer_previous_hash || '',
      transferSenderUid: entry.transfer_sender_uid || '',
      transferSenderEmail: entry.transfer_sender_email || '',
      transferRecipientUid: entry.transfer_recipient_uid || '',
      transferRecipientEmail: entry.transfer_recipient_email || '',
      createdAt: new Date(Number(entry.created_at) * 1000).toISOString()
    })));
  serverLedgerSummary = ledger.summary || { balance: Number(ledger.balance || 0), earned: 0, verified_earned: 0, promotional: 0, transferred_out: 0, transferred_in: 0, spent: 0, reserved: 0 };
  receiptEntries = ledgerEntries.filter((entry) => entry.type === 'credit' && entry.tokens > 0);
  hostedCredentials = credentials.credentials || [];
  const capField = document.querySelector('#contribution-cap');
  if (credentials.unlimited === true) capField?.removeAttribute('max');
  else capField?.setAttribute('max', '100');
  document.querySelector('#admin-cap-note')?.toggleAttribute('hidden', credentials.unlimited !== true);
  accessKeys = (keys.keys || []).filter((key) => key.status === 'active');
  availablePools = new Map((pools.pools || []).map((pool) => [pool.id, pool]));
  renderConsumerModels();
  reserveHealth = health;
  companyOverview = admin;
  rateMetadata = rates;
  modelRates = rates.rates || [];
  mediaRates = rates.media_rates || [];
  modelCatalog = rates.catalog || [];
  planCatalog = rates.plans || [];
  hostedModelCatalog = rates.hosted_models || {};
  syncContributionProviders();
  syncContributionModels();
  contributionWeights = Object.fromEntries(modelRates.map((rate) => [rate.model, rate.acu_per_basis / rate.token_basis]));
  const latestNode = hostedCredentials[0];
  if (latestNode) {
    contributionReady = latestNode.status === 'active';
    ledgerState.node = { ...ledgerState.node, ready: true, provider: latestNode.provider, model: latestNode.model, plan: latestNode.plan, scope: latestNode.scope, license: latestNode.license, eligibleForClearing: true };
    connectorCommand.removeAttribute('data-i18n');
    connectorCommand.textContent = `${translate('credentialHosted')} · ${latestNode.pool} · ${latestNode.status === 'review' ? '等待授权审核' : latestNode.status === 'invalid' ? '暂停 · 模型待核验' : latestNode.unlimited ? '管理员 · 平台每日 token 不限' : `${latestNode.used_tokens.toLocaleString(currentLocale)}/${latestNode.daily_cap.toLocaleString(currentLocale)} token`}`;
  }
  renderContributionState();
  renderLiveCapacity();
  renderReserveHealth();
  renderRateBoard();
  renderCompanyOverview();
  renderAccessKeys();
  if (routeWasCalculated) renderRouteResult(false);
}

function hydrateContributionForm() {
  if (!contributionForm) return;
  if (contributionOwner) contributionOwner.value = ledgerState.node.owner || 'organization';
  syncContributionProviders();
  contributionProvider.value = ledgerState.node.provider;
  if (!Array.from(contributionProvider.options).some((option) => option.value === contributionProvider.value)) contributionProvider.value = contributionProvider.options[0]?.value || 'Alibaba Cloud';
  syncContributionModels();
  contributionModel.value = Array.from(contributionModel.options).some((option) => option.value === ledgerState.node.model) ? ledgerState.node.model : contributionModel.options[0].value;
  syncContributionPlan();
  contributionPlan.value = Array.from(contributionPlan.options).some((option) => option.value === ledgerState.node.plan) ? ledgerState.node.plan : contributionPlan.options[0].value;
  syncContributionPlan();
  if (contributionReference) {
    contributionReference.value = referenceLooksLikeAccount(ledgerState.node.reference) ? '' : (ledgerState.node.reference || '');
    syncDefaultCapacityReference();
  }
  if (contributionScope) contributionScope.value = ledgerState.node.scope || 'workspace';
  const savedWindow = ['custom', 'always'].includes(ledgerState.node.window) ? ledgerState.node.window : 'custom';
  document.querySelector('#contribution-window').value = savedWindow;
  syncScheduleFields();
  document.querySelector('#contribution-cap').value = ledgerState.node.cap;
  connectorCommand.textContent = ledgerState.node.command;
}

Object.assign(i18n['zh-CN'], {modelTrialShortcut:'试跑所选模型',modelTrialChoiceHint:'此模型可用 OpenRouter 密钥试跑；共享池调用需另行开通。',modelCatalogChoiceHint:'可选择此模型查看配置。是否能调用，取决于供应商权限及可用的调用通道。'});
Object.assign(i18n.en, {modelTrialShortcut:'Test selected model',modelTrialChoiceHint:'Test this model with an OpenRouter key. Shared pool access is separate.',modelCatalogChoiceHint:'Select this model to view its setup. Calls depend on provider permissions and an available route.'});
function selectedTrialRoute() {
  const provider = contributionProvider?.value;
  const selected = hostedModelCatalog[provider]?.find(row => row.name === contributionModel?.value);
  return selected?.api_model && modelCatalog.find(row => row.provider === provider && row.api_model === selected.api_model && row.route_model)?.route_model;
}
function syncContributionModelHint() {
  const hint = document.querySelector('#contribution-model-hint');
  const action = document.querySelector('#contribution-model-action');
  if (!hint || !action) return;
  const route = selectedTrialRoute();
  hint.textContent = translate(route ? 'modelTrialChoiceHint' : 'modelCatalogChoiceHint');
  action.hidden = !route;
}
document.querySelector('#contribution-model-trial')?.addEventListener('click', () => {
  const route = selectedTrialRoute();
  if (!route || !trialPanel || !trialSelect) return;
  if (trialFreeOnly?.checked && !modelCatalog.some(row => row.route_model === route &&
    route.endsWith(':free') && row.input_price_per_million === 0 && row.output_price_per_million === 0)) {
    trialFreeOnly.checked = false;
  }
  renderModelTrial();
  setView('pools');
  trialPanel.open = true;
  trialSelect.value = route;
  trialPanel.scrollIntoView({block:'center'});
  trialSelect.focus({preventScroll:true});
});

function syncContributionModels() {
  if (!contributionProvider || !contributionModel) return;
  const selected = contributionModel.value;
  const catalog = (hostedModelCatalog[contributionProvider.value] || (contributionModels[contributionProvider.value] || []).map((name) => ({ name, api_model: '' }))).filter((entry) => !entry.modality || entry.modality === 'text');
  contributionModel.replaceChildren(...catalog.map(({ name, api_model: apiModel }) =>
    new Option(name + (apiModel ? ' · ' + apiModel : ''), name)));
  if (catalog.some(({ name }) => name === selected)) contributionModel.value = selected;
  syncContributionPlan();
}

function renderContributionState() {
  if (!nodeConsole) return;
  receiptEntries = ledgerEntries.filter((entry) => entry.type === 'credit' && entry.tokens > 0);
  contributionTokens = receiptEntries.reduce((sum, entry) => sum + entry.tokens, 0);
  contributionCredits = receiptEntries.reduce((sum, entry) => sum + entry.credits, 0);
  const status = nodeConsole.querySelector('.node-console-head > span > span');
  const latestCredential = hostedCredentials[0];
  status.textContent = translate(latestCredential?.status === 'paused' ? 'nodePaused' : contributionReady ? (ledgerState.node.eligibleForClearing === false ? 'nodePrivate' : 'nodeReady') : 'waitingSetup');
  nodeConsole.classList.toggle('is-ready', contributionReady);
  if (simulateUsageButton) simulateUsageButton.disabled = !contributionReady || ledgerState.node.eligibleForClearing === false;
  if (pauseCredentialButton) {
    pauseCredentialButton.hidden = !latestCredential;
    pauseCredentialButton.querySelector('span').textContent = translate(latestCredential?.status === 'paused' ? 'resumeContribution' : 'pauseContribution');
    const icon = pauseCredentialButton.querySelector('svg');
    if (icon) icon.setAttribute('data-lucide', latestCredential?.status === 'paused' ? 'play' : 'pause');
  }
  if (verifiedTokenValue) verifiedTokenValue.textContent = contributionTokens.toLocaleString(currentLocale);
  if (earnedCreditValue) earnedCreditValue.textContent = contributionCredits.toLocaleString(currentLocale, { maximumFractionDigits: 0 });
  if (!receiptList) return;
  receiptList.querySelectorAll('.receipt-row:not(.receipt-head)').forEach((row) => row.remove());
  const empty = receiptList.querySelector('#receipt-empty');
  if (empty) empty.hidden = receiptEntries.length > 0;
  receiptEntries.forEach((entry) => {
    const row = document.createElement('div');
    row.className = 'receipt-row';
    row.innerHTML = `<span>${entry.id}</span><span>${entry.model}<small>${entry.pool || 'legacy/default'}${entry.owner ? ` · ${translate(entry.owner === 'personal' ? 'ownerPersonal' : 'ownerOrganization')}` : ''}</small></span><span>${entry.tokens.toLocaleString(currentLocale)} token</span><span>+${entry.credits.toLocaleString(currentLocale, { maximumFractionDigits: 0 })} ACU</span><span class="verified">${translate('verified')}</span>`;
    receiptList.appendChild(row);
  });
  renderLedgerState();
}

function renderAccessKeys() {
  if (!accessKeyList) return;
  accessKeyList.replaceChildren();
  accessKeys.forEach((key) => {
    const row = document.createElement('div');
    row.className = 'access-key-row';
    const copy = document.createElement('span');
    const name = document.createElement('strong');
    const meta = document.createElement('small');
    name.textContent = key.name;
    meta.textContent = `${key.prefix}… · ${translate(key.status === 'active' ? 'activeKey' : 'revokedKey')}`;
    copy.append(name, meta);
    row.append(copy);
    if (key.status === 'active') {
      const button = document.createElement('button');
      button.className = 'text-button'; button.type = 'button'; button.dataset.revokeAccessKey = key.id; button.textContent = translate('revokeAccessKey');
      row.append(button);
    }
    accessKeyList.append(row);
  });
}

function formatLedgerTime(value) {
  return new Intl.DateTimeFormat(currentLocale, { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(value));
}

function ledgerEntryLabel(entry) {
  if (entry.kind === 'operations_budget') return 'operationsBudgetType';
  if (entry.kind === 'operations_in') return 'operationsInType';
  if (entry.kind === 'operations_out') return 'operationsOutType';
  if (entry.kind === 'signup_grant') return 'signupGiftType';
  if (entry.kind === 'transfer_in') return 'transferInType';
  if (entry.kind === 'transfer_out') return 'transferOutType';
  return entry.type === 'credit' ? 'earnedType' : 'spentType';
}

function ledgerEntrySubject(entry) {
  if (['transfer_in', 'operations_in'].includes(entry.kind)) return entry.transferSenderUid || entry.transferSenderEmail || translate('transferUnknownPeer');
  if (['transfer_out', 'operations_out'].includes(entry.kind)) return entry.transferRecipientUid || entry.transferRecipientEmail || translate('transferUnknownPeer');
  return entry.model;
}

function ledgerEntryDetail(entry) {
  if (entry.transferId) {
    const memo = entry.transferMemo || translate('transferNoMemo');
    const hash = entry.transferHash ? `#${entry.transferHash.slice(0, 10)}` : '';
    return `${memo}${hash ? ` · ${hash}` : ''}`;
  }
  if (!entry.tokens) return '—';
  const input = Number(entry.inputTokens || 0);
  const output = Number(entry.outputTokens || 0);
  if (input || output) {
    return `输入 ${input.toLocaleString(currentLocale)} / 输出 ${output.toLocaleString(currentLocale)}<small>合计 ${entry.tokens.toLocaleString(currentLocale)} token</small>`;
  }
  return `${entry.tokens.toLocaleString(currentLocale)} token`;
}

function escapeLedgerHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function renderLedgerState() {
  const totals = ledgerTotals();
  if (topbarAcuBalance) topbarAcuBalance.textContent = currentUser ? formatCompactAmount(totals.balance) : '—';
  const balanceKnown = Boolean(currentUser && serverLedgerSummary);
  if (overviewCreditBalance) overviewCreditBalance.textContent = balanceKnown ? `${formatCompactAmount(totals.balance)} ACU` : '— ACU';
  if (ledgerEarned) ledgerEarned.textContent = balanceKnown ? formatCompactAmount(totals.earned) : '—';
  if (ledgerVerified) ledgerVerified.textContent = balanceKnown ? formatCompactAmount(totals.verified_earned) : '—';
  if (ledgerPromotional) ledgerPromotional.textContent = balanceKnown ? formatCompactAmount(totals.promotional) : '—';
  if (ledgerSpent) ledgerSpent.textContent = balanceKnown ? formatCompactAmount(totals.spent) : '—';
  if (ledgerReserved) ledgerReserved.textContent = balanceKnown ? formatCompactAmount(totals.reserved) : '—';
  if (ledgerBalance) ledgerBalance.textContent = balanceKnown ? formatCompactAmount(totals.balance) : '—';
  for (const node of [topbarAcuBalance, overviewCreditBalance, ledgerBalance]) {
    if (node) node.title = balanceKnown ? `${totals.balance.toLocaleString(currentLocale)} ACU` : '';
  }
  if (!ledgerTable) return;
  ledgerTable.querySelectorAll('.ledger-table-row:not(.ledger-table-head)').forEach((row) => row.remove());
  const filter = ledgerFilter?.value || 'all';
  const visibleEntries = ledgerEntries.filter((entry) => filter === 'all' || entry.type === filter);
  const empty = ledgerTable.querySelector('#ledger-table-empty');
  if (empty) empty.hidden = visibleEntries.length > 0;
  visibleEntries.forEach((entry) => {
    const row = document.createElement('div');
    row.className = 'ledger-table-row';
    const sign = entry.type === 'credit' ? '+' : '−';
    const kindLabel = ledgerEntryLabel(entry);
    row.innerHTML = `<span>${escapeLedgerHtml(entry.id)}</span><span class="ledger-kind ${entry.type}"><i></i>${escapeLedgerHtml(translate(kindLabel))}</span><span>${escapeLedgerHtml(ledgerEntrySubject(entry))}<small>${escapeLedgerHtml(entry.transferId || entry.pool || 'legacy/default')}</small></span><span>${escapeLedgerHtml(ledgerEntryDetail(entry))}</span><span class="ledger-change ${entry.type}" title="${Number(entry.credits).toLocaleString(currentLocale)} ACU">${sign}${formatCompactAmount(entry.credits)} ACU</span><span>${escapeLedgerHtml(formatLedgerTime(entry.createdAt))}</span>`;
    ledgerTable.appendChild(row);
  });
  const activityList = document.querySelector('#overview-activity-list');
  if (activityList) activityList.replaceChildren();
  if (activityList && !ledgerEntries.length) {
    const empty = document.createElement('div'); empty.className = 'live-empty'; empty.textContent = translate('noReceipts'); activityList.append(empty);
  }
  ledgerEntries.slice(0, 3).forEach((entry) => {
    const row = document.createElement('div');
    row.className = 'activity-row user-ledger';
    const kindLabel = ledgerEntryLabel(entry);
    const icon = entry.kind.startsWith('transfer') ? 'send' : entry.type === 'credit' ? 'gift' : 'bot';
    row.innerHTML = `<div class="activity-icon ${entry.type === 'credit' ? 'icon-green' : 'icon-blue'}"><i data-lucide="${icon}"></i></div><div class="activity-info"><strong>${escapeLedgerHtml(translate(kindLabel))}</strong><span>${escapeLedgerHtml(ledgerEntrySubject(entry))} · ACU</span></div><div class="activity-amount ${entry.type === 'credit' ? 'amount-positive' : 'amount-negative'}">${entry.type === 'credit' ? '+' : '−'}${formatCompactAmount(entry.credits)}</div><time>${escapeLedgerHtml(formatLedgerTime(entry.createdAt))}</time>`;
    activityList?.append(row);
  });
  window.lucide?.createIcons();
}

contributionProvider?.addEventListener('change', () => {
  syncContributionModels();
  syncDefaultCapacityReference({ force: referenceLooksLikeAccount(contributionReference?.value) });
});
contributionOwner?.addEventListener('change', () => {
  syncContributionPlan();
  syncDefaultCapacityReference({ force: referenceLooksLikeAccount(contributionReference?.value) });
});
contributionModel?.addEventListener('change', () => {
  syncContributionPlan();
  syncDefaultCapacityReference({ force: referenceLooksLikeAccount(contributionReference?.value) });
});
contributionPlan?.addEventListener('change', () => {
  syncContributionPlan();
  syncDefaultCapacityReference({ force: referenceLooksLikeAccount(contributionReference?.value) });
});
contributionReference?.addEventListener('blur', () => {
  syncDefaultCapacityReference({ force: referenceLooksLikeAccount(contributionReference.value) });
});
document.querySelector('#contribution-window')?.addEventListener('change', syncScheduleFields);
contributionScope?.addEventListener('change', () => {
  if (contributionScope.value === 'contract') showToast(translate('crossScopeLocked'));
});
const timeToMinutes = (value) => { const [hour, minute] = String(value || '00:00').split(':').map(Number); return hour * 60 + minute; };
const deviceTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

function selectedTimezone() {
  return contributionTimezone?.value && contributionTimezone.value !== 'auto' ? contributionTimezone.value : deviceTimezone;
}

function updateTimezonePreview() {
  if (!contributionTimezone || !timezonePreview) return;
  const zone = selectedTimezone();
  try {
    const localTime = new Intl.DateTimeFormat(currentLocale, { timeZone: zone, dateStyle: 'medium', timeStyle: 'short' }).format(new Date());
    timezonePreview.textContent = `${zone} · ${translate('timezoneCurrent')} ${localTime}`;
  } catch {
    timezonePreview.textContent = zone;
  }
}

contributionTimezone?.addEventListener('change', updateTimezonePreview);
updateTimezonePreview();

contributionForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const windowValue = document.querySelector('#contribution-window').value;
  const cap = document.querySelector('#contribution-cap').value;
  const plan = contributionPlan?.value || 'billing';
  const sharingMode = contributionSharingMode?.value || 'exclusive';
  const reference = syncDefaultCapacityReference({ force: referenceLooksLikeAccount(contributionReference?.value) });
  const scope = contributionScope?.value || 'workspace';
  const owner = contributionOwner?.value || 'organization';
  const eligibleForClearing = !currentContributionIsRestricted() && scope !== 'private' && scope !== 'contract';
  const license = eligibleForClearing ? (currentContributionIsAuthorized() ? 'personal-authorized' : owner === 'personal' ? 'personal-api' : 'organization-authorized') : 'personal-restricted';
  if (!eligibleForClearing) {
    contributionReady = false;
    connectorCommand.textContent = translate('restrictedPlanNotice');
    renderContributionState();
    showToast(translate('restrictedPlanNotice'));
    return;
  }
  if (!currentUser) {
    showToast(translate('loginRequired'));
    openAuth();
    return;
  }
  const apiKey = contributionApiKey?.value.trim();
  if (!apiKey) { showToast(translate('hostKeyRequired')); contributionApiKey?.focus(); return; }
  const always = windowValue === 'always';
  const windowStart = always ? 0 : timeToMinutes(document.querySelector('#contribution-start').value);
  const windowEnd = always ? 0 : timeToMinutes(document.querySelector('#contribution-end').value);
  const submit = contributionForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    const credential = await apiRequest('/api/credentials', { method: 'POST', body: JSON.stringify({ provider: contributionProvider.value, model: contributionModel.value, plan, license, scope, api_key: apiKey, authorization_reference: document.querySelector('#provider-authorization')?.value.trim() || '', authorized_sharing: document.querySelector('#provider-sharing-consent')?.checked === true, mimo_region: document.querySelector('#mimo-region')?.value || 'cn', sharing_mode: sharingMode, window_start: windowStart, window_end: windowEnd, timezone_offset: -new Date().getTimezoneOffset(), timezone_name: selectedTimezone(), daily_cap: Number(cap) * 1000000 }) });
    contributionApiKey.value = '';
    connectorCommand.removeAttribute('data-i18n');
    connectorCommand.textContent = `${translate('credentialHosted')} · ${credential.key_hint} · ${credential.pool}`;
    contributionReady = credential.status === 'active';
    ledgerState.node = { ready: true, owner, provider: contributionProvider.value, model: contributionModel.value, plan, reference, scope, license, eligibleForClearing, window: windowValue, cap: Number(cap), command: translate('credentialHosted') };
    await syncServerState();
    showToast(translate('scheduleSaved'));
  } catch (error) {
    showToast(error.message || translate('connectorFailed'));
  } finally {
    submit.disabled = false;
  }
});

pauseCredentialButton?.addEventListener('click', async () => {
  const credential = hostedCredentials[0];
  if (!credential) return;
  pauseCredentialButton.disabled = true;
  try {
    await apiRequest(`/api/credentials/${credential.id}/status`, { method: 'POST', body: JSON.stringify({ paused: credential.status !== 'paused' }) });
    await syncServerState();
  } catch (error) { showToast(error.message); }
  finally { pauseCredentialButton.disabled = false; }
});

simulateUsageButton?.addEventListener('click', async () => {
  if (!currentUser) return openAuth();
  try { await syncServerState(); showToast(translate('refreshLedger')); } catch (error) { showToast(error.message); }
});

ledgerFilter?.addEventListener('change', renderLedgerState);

transferForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!currentUser) { showToast(translate('loginRequired')); openAuth(); return; }
  const recipient = transferRecipient?.value.trim();
  const amount = Number(transferAmount?.value || 0);
  const memo = transferMemo?.value.trim();
  if (!recipient) return (transferError.textContent = translate('transferRecipientRequired'), transferError.hidden = false);
  if (!Number.isInteger(amount) || amount < 1) return (transferError.textContent = translate('transferInvalidAmount'), transferError.hidden = false);
  const button = transferForm.querySelector('button[type="submit"]');
  const transferSignature = JSON.stringify([recipient, amount, memo || '']);
  if (transferForm.dataset.transferSignature !== transferSignature) {
    transferForm.dataset.transferSignature = transferSignature;
    transferForm.dataset.idempotencyKey = 'web-transfer-' + (crypto.randomUUID?.() || (Date.now() + '-' + Math.random().toString(16).slice(2)));
  }
  transferError.hidden = true;
  button.disabled = true;
  try {
    const result = await apiRequest('/api/transfers', {
      method: 'POST',
      headers: { 'Idempotency-Key': transferForm.dataset.idempotencyKey },
      body: JSON.stringify({ recipient, amount, memo })
    });
    transferRecipient.value = '';
    transferAmount.value = '';
    transferMemo.value = '';
    delete transferForm.dataset.transferSignature;
    delete transferForm.dataset.idempotencyKey;
    await syncServerState();
    renderLedgerState();
    showToast(translate('transferSucceeded') + ' · ' + result.tx_hash.slice(0, 10));
  } catch (error) {
    const key = {
      RECIPIENT_REQUIRED: 'transferRecipientRequired',
      RECIPIENT_NOT_FOUND: 'transferRecipientNotFound',
      SELF_TRANSFER: 'transferSelfError',
      INSUFFICIENT_BALANCE: 'transferInsufficient',
      INVALID_AMOUNT: 'transferInvalidAmount',
      INVALID_PHONE: 'authInvalidPhone',
      AUTH_REQUIRED: 'loginRequired',
      HTTPS_REQUIRED: 'serverAccountNote'
    }[error.code];
    transferError.textContent = key ? translate(key) : error.message;
    transferError.hidden = false;
  } finally {
    button.disabled = false;
  }
});

async function settleRoute() {
  if (!pendingRouteSpend) return;
  if (!currentUser) { showToast(translate('loginRequired')); openAuth(); return; }
  const prompt = routePrompt?.value.trim();
  if (!prompt) { showToast(translate('promptRequired')); routePrompt?.focus(); return; }
  const button = document.querySelector('[data-pay-route]');
  if (button) button.disabled = true;
  try {
    const created = await apiRequest('/api/inference', { method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID?.() || `web-${Date.now()}` }, body: JSON.stringify({ pool: pendingRouteSpend.pool, prompt, max_tokens: pendingRouteSpend.maxTokens }) });
    showToast(translate('requestQueued'));
    const result = await waitForInference(created.id);
    if (result.status !== 'succeeded') throw new Error(result.error || translate('requestFailed'));
    const content = result.response?.choices?.[0]?.message?.content || result.response?.content?.[0]?.text || JSON.stringify(result.response);
    routeResult.insertAdjacentHTML('beforeend', `<div class="route-live-response"><strong>${translate('requestSucceeded')}</strong><p></p></div>`);
    routeResult.querySelector('.route-live-response p').textContent = content;
    pendingRouteSpend = null;
    await syncServerState();
    showToast(translate('requestSucceeded'));
  } catch (error) {
    showToast(error.code === 'INSUFFICIENT_ACU' ? translate('insufficientPoolCredits') : error.message);
    if (button) button.disabled = false;
  }
}

async function waitForInference(requestId) {
  for (let attempt = 0; attempt < 90; attempt += 1) {
    const result = await apiRequest(`/api/inference/${requestId}`);
    if (['succeeded', 'failed'].includes(result.status)) return result;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error('等待节点超时，请稍后在账本查看');
}

document.querySelector('#generate-access-key')?.addEventListener('click', async () => {
  if (!currentUser) { openAuth(); return; }
  try {
    const result = await apiRequest('/api/access-keys', { method: 'POST', body: JSON.stringify({ name: '默认调用密钥' }) });
    accessKeyValue.textContent = result.api_key;
    accessKeyOutput.hidden = false;
    await syncServerState();
    showToast(translate('accessKeyCreated'));
  } catch (error) { showToast(error.message); }
});

document.querySelector('#copy-access-key')?.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(accessKeyValue.textContent); showToast(translate('accessKeyCopied')); } catch { showToast(translate('requestFailed')); }
});

accessKeyList?.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-revoke-access-key]');
  if (!button) return;
  button.disabled = true;
  try { await apiRequest(`/api/access-keys/${button.dataset.revokeAccessKey}/revoke`, { method: 'POST', body: '{}' }); await syncServerState(); }
  catch (error) { showToast(error.message); button.disabled = false; }
});

document.querySelector('#copy-command')?.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(connectorCommand.textContent); } catch { /* clipboard may be unavailable in local preview */ }
  showToast(translate('commandCopied'));
});

function setView(view, options = {}) {
  if (document.body.classList.contains('is-auth-open')) closeAuth();
  setNavigationOpen(false);
  document.querySelectorAll('[id^="view-"]').forEach((node) => { node.hidden = node.id !== `view-${view}`; });
  let activeNav = null;
  document.querySelectorAll('.nav-item[data-view]').forEach((node) => {
    const active = node.dataset.view === view;
    node.classList.toggle('active', active);
    if (active) activeNav = node;
  });
  if (activeNav && window.matchMedia('(max-width: 920px)').matches && document.body.classList.contains('nav-open')) {
    activeNav.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  const title = document.querySelector('.breadcrumb strong');
  const active = document.querySelector(`.nav-item[data-view="${view}"] span`);
  if (title && active) title.textContent = active.textContent;
  if (!options.skipUrl && window.history?.replaceState) {
    const url = new URL(window.location.href);
    if (view === 'overview') url.searchParams.delete('view');
    else url.searchParams.set('view', view);
    window.history.replaceState({ view }, '', `${url.pathname}${url.search}${url.hash}`);
  }
  if (!options.keepScroll) window.scrollTo({ top: 0, behavior: 'auto' });
}

function showToast(message, failed = false) {
  if (!toast) return;
  toast.querySelector('span').textContent = message;
  toast.querySelector('svg, i')?.toggleAttribute('hidden', failed);
  toast.setAttribute('aria-hidden', 'false');
  toast.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.classList.remove('show');
    toast.setAttribute('aria-hidden', 'true');
  }, 2600);
}

// 生产账户使用 HttpOnly + Secure Cookie，密码不写入浏览器存储。
const authBackdrop = document.querySelector('#auth-backdrop');
const authForm = document.querySelector('#auth-form');
const authEmail = document.querySelector('#auth-email');
const authPhone = document.querySelector('#auth-phone');
const authPhoneField = document.querySelector('#auth-phone-field');
const authPassword = document.querySelector('#auth-password');
const authConfirm = document.querySelector('#auth-confirm');
const authConfirmField = document.querySelector('#auth-confirm-field');
const authError = document.querySelector('#auth-error');
const authSubmit = document.querySelector('#auth-submit');
const authSession = document.querySelector('#auth-session');
const authSessionEmail = document.querySelector('#auth-session-email');
const authShowPassword = document.querySelector('#auth-show-password');
const profileBackdrop = document.querySelector('#profile-backdrop');
const profileForm = document.querySelector('#profile-form');
const profileName = document.querySelector('#profile-name');
const profileUid = document.querySelector('#profile-uid');
const profileEmail = document.querySelector('#profile-email');
const profileSubtitle = document.querySelector('#profile-subtitle');
const profileAvatarPreview = document.querySelector('#profile-avatar-preview');
const profileAvatarButton = document.querySelector('#profile-avatar-button');
const profileAvatarFile = document.querySelector('#profile-avatar-file');
const profileColorRow = document.querySelector('#profile-color-row');
const profileError = document.querySelector('#profile-error');
const avatarPalette = ['#5f7f21', '#2f7d68', '#336f9f', '#6f5aa8', '#a65d32', '#8c3f55', '#4f6f2b', '#2f5f73'];
let pendingAvatarData = '';
let pendingAvatarColor = '';
let authMode = 'login';
let loginChallenge = '';
const authCode = document.querySelector('#auth-code');
const authCodeField = document.querySelector('#auth-code-field');
const authCodeNote = document.querySelector('#auth-code-note');
const authResend = document.querySelector('#auth-code-resend');
function hashString(value) { return Array.from(String(value || '')).reduce((hash, char) => ((hash << 5) - hash + char.charCodeAt(0)) | 0, 0); }
function userDisplayName(user = currentUser) { return user?.display_name || user?.email?.split('@')[0] || 'weavetoken'; }
function userInitials(user = currentUser) {
  const source = (userDisplayName(user) || user?.email || 'CM').replace(/@.*$/, '');
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : source.slice(0, 2)).toUpperCase();
}
function userAvatarColor(user = currentUser) { return user?.avatar_color || avatarPalette[Math.abs(hashString(user?.uid || user?.email || 'cm')) % avatarPalette.length]; }
function paintAvatar(element, user = currentUser) {
  if (!element) return;
  element.style.setProperty('--avatar-bg', userAvatarColor(user));
  const image = user?.avatar_data || '';
  if (image) {
    element.classList.add('has-image');
    element.style.backgroundImage = `url("${image}")`;
    element.textContent = '';
  } else {
    element.classList.remove('has-image');
    element.style.backgroundImage = '';
    element.textContent = user ? userInitials(user) : '—';
  }
}
function renderMembershipState() {
  if (!proMembershipCard || !proCheckoutButton || !proStatus) return;
  const active = currentUser?.membership?.plan === 'pro' && ['active', 'trialing'].includes(currentUser?.membership?.status);
  proMembershipCard.classList.toggle('is-active', Boolean(active));
  proCheckoutButton.disabled = Boolean(active) || localPreviewMode;
  proCheckoutButton.textContent = translate(active ? 'proActive' : localPreviewMode ? 'proPaymentUnavailable' : 'openPro');
  proStatus.textContent = translate(active ? 'proActive' : currentUser ? 'proSecureCheckout' : 'proLoginFirst');
}
function renderAuthState() {
  const loggedIn = Boolean(currentUser);
  authForm.hidden = loggedIn; authSession.hidden = !loggedIn;
  const tabs = authBackdrop?.querySelector('.auth-tabs');
  if (tabs) tabs.hidden = loggedIn;
  if (loggedIn) authSessionEmail.innerHTML = `${userDisplayName()}<small>${currentUser.email} · ${currentUser.uid || ''}</small>`;
  document.querySelector('#auth-title').textContent = translate(loggedIn ? 'authAccountTitle' : authMode === 'register' ? 'authRegisterTitle' : 'authLoginTitle');
  const accountLabel = loggedIn ? userDisplayName() : 'weavetoken';
  if (workspaceLabel) workspaceLabel.textContent = accountLabel;
  if (breadcrumbAccount) breadcrumbAccount.textContent = accountLabel;
  if (userAccountLabel) userAccountLabel.textContent = loggedIn ? userDisplayName() : translate('authLogin');
  if (userAccountRole) userAccountRole.textContent = loggedIn ? translate(currentUser.role === 'platform_owner' ? 'platformOwner' : 'administrator') : 'weavetoken';
  paintAvatar(userAvatar, loggedIn ? currentUser : null);
  if (overviewDate) overviewDate.textContent = new Intl.DateTimeFormat(currentLocale, { dateStyle: 'medium' }).format(new Date());
  document.querySelectorAll('[data-auth-label]').forEach((node) => { node.textContent = translate(loggedIn ? 'authAccount' : 'authLogin'); });
  document.querySelectorAll('[data-auth-open]').forEach((button) => button.setAttribute('aria-label', translate(loggedIn ? 'authAccount' : 'authLogin')));
  document.querySelectorAll('[data-account-sign-in]').forEach((node) => node.hidden = loggedIn);
  document.querySelectorAll('[data-account-ledger]').forEach((node) => node.hidden = !loggedIn);
  renderCompanyOverview();
  renderMembershipState();
}
function setAuthMode(mode) {
  loginChallenge = '';
  authCode.value = '';
  authCode.required = false;
  authCode.disabled = true;
  authCodeField.hidden = localPreviewMode;
  authCodeNote.hidden = localPreviewMode;
  authCodeNote.textContent = translate('authCodeHelp');
  authResend.hidden = true;
  authMode = mode; authConfirmField.hidden = mode !== 'register'; authConfirm.required = mode === 'register';
  if (authPhoneField) authPhoneField.hidden = mode !== 'register';
  document.querySelectorAll('[data-auth-mode]').forEach((button) => button.classList.toggle('active', button.dataset.authMode === mode));
  document.querySelector('#auth-title').textContent = translate(currentUser ? 'authAccountTitle' : mode === 'login' ? 'authLoginTitle' : 'authRegisterTitle'); authSubmit.textContent = translate(localPreviewMode ? (mode === 'login' ? 'authLogin' : 'authRegister') : 'authSendCode'); authError.hidden = true;
}
function openAuth() { setNavigationOpen(false); renderAuthState(); setAuthMode('login'); authBackdrop?.removeAttribute('hidden'); document.body.classList.add('is-auth-open'); window.scrollTo({top:0}); authEmail?.focus({preventScroll:true}); window.lucide?.createIcons(); }
function closeAuth() { authBackdrop.hidden = true; document.body.classList.remove('is-auth-open'); document.body.style.overflow = '';
  const url = new URL(location.href); url.searchParams.delete('auth'); url.searchParams.delete('return'); history.replaceState({}, '', url.pathname + url.search + url.hash); authError.hidden = true; authShowPassword.checked = false; authPassword.type = 'password'; authConfirm.type = 'password'; }
function renderProfileColors() {
  if (!profileColorRow) return;
  profileColorRow.innerHTML = '';
  avatarPalette.forEach((color) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.style.setProperty('--swatch', color);
    button.className = color === pendingAvatarColor ? 'active' : '';
    button.addEventListener('click', () => { pendingAvatarColor = color; pendingAvatarData = ''; renderProfile(); });
    profileColorRow.append(button);
  });
}
function renderProfile() {
  if (!currentUser) return;
  pendingAvatarColor = pendingAvatarColor || userAvatarColor();
  if (profileName) profileName.value = userDisplayName();
  if (profileUid) profileUid.value = currentUser.uid || '';
  if (profileEmail) profileEmail.value = currentUser.email || '';
  if (profileSubtitle) profileSubtitle.textContent = currentUser.email || '';
  paintAvatar(profileAvatarPreview, { ...currentUser, avatar_color: pendingAvatarColor, avatar_data: pendingAvatarData || currentUser.avatar_data || '' });
  renderProfileColors();
  if (profileError) profileError.hidden = true;
}
function openProfile() {
  if (!currentUser) return openAuth();
  pendingAvatarData = currentUser.avatar_data || '';
  pendingAvatarColor = userAvatarColor();
  renderProfile();
  profileBackdrop?.removeAttribute('hidden');
  document.body.style.overflow = 'hidden';
  profileName?.focus();
  window.lucide?.createIcons();
}
function closeProfile() { if (profileBackdrop) profileBackdrop.hidden = true; document.body.style.overflow = ''; if (profileError) profileError.hidden = true; }
async function logoutCurrentUser() {
  try { await apiRequest('/api/auth/logout', { method: 'POST', body: '{}' }); } catch { /* 过期会话也应允许本地退出 */ }
  rememberUser(null);
  ledgerEntries.splice(0, ledgerEntries.length);
  serverLedgerSummary = null;
  receiptEntries = [];
  hostedCredentials = [];
  document.querySelector('#contribution-cap')?.setAttribute('max', '100');
  document.querySelector('#admin-cap-note')?.setAttribute('hidden', '');
  accessKeys = [];
  availablePools.clear();
  reserveHealth = null;
  companyOverview = null;
  contributionReady = false;
  renderAuthState();
  renderContributionState();
  renderLiveCapacity();
  renderReserveHealth();
  closeAuth();
  closeProfile();
  openAuth();
  showToast(translate('authLoggedOut'));
}
authShowPassword?.addEventListener('change', () => {
  const type = authShowPassword.checked ? 'text' : 'password';
  authPassword.type = type;
  authConfirm.type = type;
});
document.addEventListener('click', async (event) => {
  if (event.target.closest('[data-auth-open]')) currentUser ? openProfile() : openAuth();
  if (event.target.closest('[data-auth-close]') || event.target === authBackdrop) closeAuth();
  if (event.target.closest('[data-profile-close]') || event.target === profileBackdrop) closeProfile();
  if (event.target.closest('[data-auth-mode]')) setAuthMode(event.target.closest('[data-auth-mode]').dataset.authMode);
  if (event.target.closest('#auth-logout') || event.target.closest('#profile-logout')) await logoutCurrentUser();
});
profileAvatarButton?.addEventListener('click', () => profileAvatarFile?.click());
profileAvatarFile?.addEventListener('change', () => {
  const file = profileAvatarFile.files?.[0];
  if (!file) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    profileError.textContent = translate('profileAvatarInvalid'); profileError.hidden = false; return;
  }
  if (file.size > 240000) {
    profileError.textContent = translate('profileAvatarTooLarge'); profileError.hidden = false; return;
  }
  const reader = new FileReader();
  reader.onload = () => { pendingAvatarData = String(reader.result || ''); renderProfile(); };
  reader.readAsDataURL(file);
});
profileForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!currentUser) return openAuth();
  const button = profileForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const result = await apiRequest('/api/profile', { method: 'POST', body: JSON.stringify({ display_name: profileName.value.trim(), avatar_color: pendingAvatarColor, avatar_data: pendingAvatarData }) });
    rememberUser(result.user);
    renderAuthState();
    closeProfile();
    showToast(translate('profileSaved'));
  } catch (error) {
    profileError.textContent = error.message;
    profileError.hidden = false;
  } finally {
    button.disabled = false;
  }
});
authForm?.addEventListener('submit', async (event) => {
  event.preventDefault(); const email = authEmail.value.trim().toLowerCase(); const password = authPassword.value;
  if (!email || !password) return (authError.textContent = translate('authRequired'), authError.hidden = false);
  if (password.length < 10) return (authError.textContent = translate('authPasswordShort'), authError.hidden = false);
  if (authMode === 'register' && password !== authConfirm.value) return (authError.textContent = translate('authMismatch'), authError.hidden = false);
  const resend = event.submitter === authResend;
  if (!authEmail.reportValidity()) return;
  if (!resend && loginChallenge && !/^\d{6}$/.test(authCode.value)) {
    authError.textContent = translate('authCodeRequired');
    authError.hidden = false;
    authCode.focus();
    return;
  }
  const mode = authMode;
  authSubmit.disabled = true;
  authResend.disabled = true;
  try {
    const body = { email, password };
    if (!resend && loginChallenge) Object.assign(body,{challenge:loginChallenge,code:authCode.value});
    if (authMode === 'register' && authPhone?.value.trim()) body.phone = authPhone.value.trim();
    const result = await apiRequest(`/api/auth/${authMode === 'register' ? 'register' : 'login'}`, { method: 'POST', body: JSON.stringify(body) });
    if (authMode !== mode) return;
    if (result.verification_required) {
      loginChallenge = result.challenge;
      authCodeField.hidden = false;
      authCodeNote.hidden = false;
      authCode.value = '';
      authCode.disabled = false;
      authCodeNote.textContent = translate('authCodeSent');
      authResend.hidden = false;
      authError.hidden = true;
      authSubmit.textContent = translate(mode === 'register' ? 'authVerifyRegister' : 'authVerifyCode');
      authCode.focus();
      return;
    }
    rememberUser(result.user);
    authPassword.value = ''; authConfirm.value = ''; if (authPhone) authPhone.value = '';
    closeAuth(); renderAuthState(); await syncServerState();
    showToast(translate(authMode === 'register' ? 'authRegistered' : 'authLogin'));
    if (authReturnPath) window.location.assign(authReturnPath);
  } catch (error) {
    const key = { EMAIL_EXISTS: 'authExists', PHONE_EXISTS: 'authPhoneExists', INVALID_PHONE: 'authInvalidPhone', INVALID_CREDENTIALS: 'authInvalid', WEAK_PASSWORD: 'authPasswordShort', HTTPS_REQUIRED: 'serverAccountNote' }[error.code];
    authError.textContent = key ? translate(key) : error.message;
    authError.hidden = false;
  } finally { authSubmit.disabled = false; authResend.disabled = false; }
});
proCheckoutButton?.addEventListener('click', async () => {
  if (!currentUser) return openAuth();
  proCheckoutButton.disabled = true;
  try {
    const result = await apiRequest('/api/membership/checkout', { method: 'POST', body: '{}' });
    const checkout = new URL(result.checkout_url);
    if (checkout.protocol !== 'https:' || checkout.hostname !== 'checkout.stripe.com') throw new Error(translate('proCheckoutFailed'));
    window.location.assign(checkout.href);
  } catch (error) {
    proCheckoutButton.disabled = false;
    const message = error.code === 'PAYMENTS_NOT_CONFIGURED' ? translate('proPaymentUnavailable') : error.message || translate('proCheckoutFailed');
    showToast(message);
  }
});
document.querySelectorAll('[data-pro-target]').forEach((button) => button.addEventListener('click', () => {
  setView('overview', { keepScroll: true });
  window.requestAnimationFrame(() => {
    proMembershipCard?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    proMembershipCard?.classList.add('is-highlighted');
    window.setTimeout(() => proMembershipCard?.classList.remove('is-highlighted'), 1400);
  });
}));
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && authBackdrop && !authBackdrop.hidden) closeAuth(); if (event.key === 'Escape' && profileBackdrop && !profileBackdrop.hidden) closeProfile(); });
renderAuthState();

const authParams = new URLSearchParams(window.location.search);
const requestedAuth = authParams.get('auth');
const rawAuthReturn = authParams.get('return') || '';
const authReturnPath = (() => {
  if (!rawAuthReturn.startsWith('/')) return '';
  try {
    const target = new URL(rawAuthReturn, window.location.origin);
    return target.origin === window.location.origin && target.pathname === '/game/'
      ? target.pathname + target.search + target.hash : '';
  } catch { return ''; }
})();

async function initializeModelCatalog() {
  try {
    const rates = await apiRequest('/api/rates');
    rateMetadata = rates;
    modelRates = rates.rates || [];
    mediaRates = rates.media_rates || [];
    modelCatalog = rates.catalog || [];
    planCatalog = rates.plans || [];
    hostedModelCatalog = rates.hosted_models || {};
    syncContributionProviders();
    syncContributionModels();
    renderRateBoard();
  } catch (error) { console.warn('模型目录读取失败', error.code); }
}

async function initializeSession(attempt = 0) {
  if (!productionMode) {
    if (requestedAuth === 'login') openAuth();
    return;
  }
  try {
    const result = await apiRequest('/api/auth/me');
    rememberUser(result.user);
    renderAuthState();
    await syncServerState();
    if (authReturnPath) window.location.assign(authReturnPath);
  } catch (error) {
    if (error.status === 401 || ['AUTH_REQUIRED', 'SESSION_EXPIRED'].includes(error.code)) {
      rememberUser(null);
      renderAuthState();
      if (requestedAuth === 'login') openAuth();
      return;
    }
    if (attempt < 2) {
      window.setTimeout(() => initializeSession(attempt + 1), 700 * (attempt + 1));
      return;
    }
    renderAuthState();
    showToast(translate('sessionCheckFailed'));
  }
}

Object.entries({'zh-CN':'功能菜单','zh-TW':'功能選單',en:'Menu',ja:'メニュー',ko:'메뉴',de:'Menü',fr:'Menu',es:'Menú',pt:'Menu',it:'Menu'}).forEach(([locale,label]) => { i18n[locale].mobileMenu = label; });
document.querySelector('[data-i18n="mobileMenu"]').textContent = translate('mobileMenu');

function setNavigationOpen(open) {
  document.body.classList.toggle('nav-open', open);
  const toggle = document.querySelector('#mobile-menu-toggle');
  toggle?.setAttribute('aria-expanded', String(open));
  toggle?.setAttribute('aria-label', translate(open ? 'closeNavigation' : 'openNavigation'));
  const scrim = document.querySelector('#nav-scrim'); if (scrim) scrim.hidden = !open;
}
document.querySelector('#mobile-menu-toggle')?.addEventListener('click', () => setNavigationOpen(!document.body.classList.contains('nav-open')));
document.querySelector('#nav-scrim')?.addEventListener('click', () => setNavigationOpen(false));
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && document.body.classList.contains('nav-open')) {setNavigationOpen(false);document.querySelector('#mobile-menu-toggle')?.focus();} });
const preferencesLanguage = document.querySelector('#preferences-language');
if (preferencesLanguage && languageSelect) preferencesLanguage.innerHTML = languageSelect.innerHTML;
preferencesLanguage?.addEventListener('change', () => applyLanguage(preferencesLanguage.value));
function syncSharedPreferences() {
  const voice = document.querySelector('#preferences-voice');
  const storedVoice = storage?.getItem('cm-game-voice') || 'full';
  if (voice) voice.value = ['full','sfx','off'].includes(storedVoice) ? storedVoice : 'full';
  const motion = storage?.getItem('weavetoken:motion') === 'reduce' ? 'reduce' : 'system';
  document.documentElement.dataset.motion = motion;
  const control = document.querySelector('#preferences-motion'); if (control) control.value = motion;
}
document.querySelector('#preferences-voice')?.addEventListener('change', (event) => {storage?.setItem('cm-game-voice', event.target.value); syncSharedPreferences();});
document.querySelector('#preferences-motion')?.addEventListener('change', (event) => {storage?.setItem('weavetoken:motion', event.target.value); syncSharedPreferences();});
window.addEventListener('storage', (event) => {if (['cm-game-voice','weavetoken:motion'].includes(event.key)) syncSharedPreferences();});
syncSharedPreferences();

const savedLocale = storage?.getItem('quota-language');
const browserLocale = typeof navigator !== 'undefined' ? navigator.language : 'zh-CN';
const initialLocale = savedLocale || (i18n[browserLocale] ? browserLocale : Object.keys(i18n).find((locale) => browserLocale?.startsWith(locale.split('-')[0]))) || 'zh-CN';
applyTheme(storage?.getItem('capacitymesh:theme') || 'system');
hydrateContributionForm();
persistLedger();
applyLanguage(initialLocale);
const deepLinkedView = new URLSearchParams(window.location.search).get('view');
if (['overview', 'pools', 'ledger', 'routing', 'members', 'providers', 'settings'].includes(deepLinkedView)) setView(deepLinkedView, { skipUrl: true, keepScroll: true });
initializeModelCatalog();
initializeSession();
window.lucide?.createIcons();
window.addEventListener('load', () => window.lucide?.createIcons(), { once: true });
