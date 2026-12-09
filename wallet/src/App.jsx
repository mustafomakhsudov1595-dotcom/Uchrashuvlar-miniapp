import { AppProvider, useApp } from './store.jsx';
import { t } from './i18n/index.js';
import { ErrorBox, I, Skeleton } from './ui.jsx';
import { AccountSheet, ClientSheet, DebtPaySheet, DebtSheet, PeriodSheet, ProjectSheet, QuickSheet, TaskSheet, TransferSheet, TxEditSheet, TxSheet } from './forms.jsx';
import Home, { CardsSheet } from './screens/Home.jsx';
import Finance, { AccountDetail, DebtDetail, TxDetail, TxList } from './screens/Finance.jsx';
import Projects, { ProjectDetail } from './screens/Projects.jsx';
import Clients, { ClientDetail } from './screens/Clients.jsx';
import More, { Assistant, Categories, Help, ImportLegacy, Recurring, Reports, Search, Settings, Tasks, Upcoming } from './screens/More.jsx';

const SHEETS = { tx: TxSheet, transfer: TransferSheet, debt: DebtSheet, debtpay: DebtPaySheet, project: ProjectSheet, client: ClientSheet, task: TaskSheet, account: AccountSheet, txedit: TxEditSheet, period: PeriodSheet, quick: QuickSheet, cards: CardsSheet };
const renderSheet = ({ name, props }) => { const C = SHEETS[name]; return C ? <C {...props} /> : null; };

const VIEWS = {
  tx: (p) => <TxDetail {...p} />, account: (p) => <AccountDetail {...p} />, debt: (p) => <DebtDetail {...p} />, project: (p) => <ProjectDetail {...p} />, client: (p) => <ClientDetail {...p} />,
  tasks: () => <Tasks />, reports: () => <Reports />, assistant: (p) => <Assistant {...p} />, search: () => <Search />, settings: () => <Settings />, help: () => <Help />,
  categories: () => <Categories />, recurring: () => <Recurring />, upcoming: () => <Upcoming />, import: () => <ImportLegacy />, txlist: () => <><TxList /></>,
};
const TABS = [['home', I.home, 'nav.home', Home], ['fin', I.wallet, 'nav.fin', Finance], ['proj', I.folder, 'nav.proj', Projects], ['cli', I.users, 'nav.cli', Clients], ['more', I.grid, 'nav.more', More]];

function Shell() {
  const { boot, bootErr, refresh, nav, setTab, openSheet } = useApp();
  if (!boot) return <div className="app">{bootErr ? <ErrorBox error={bootErr} onRetry={() => refresh().catch(() => {})} /> : <Skeleton rows={4} h={90} />}</div>;
  const top = nav.stack[nav.stack.length - 1], View = top && VIEWS[top.v];
  const tb = (i, cls) => { const [k, Ic, label] = TABS[i]; return tabBtn(k, Ic, label, cls); };
  const tabBtn = (k, Ic, label, cls) => <button key={k} className={cls} aria-label={t(label)} aria-current={nav.tab === k && !nav.stack.length ? 'page' : undefined} onClick={() => setTab(k)}><Ic />{cls === 'tab' ? <span>{t(label + 'S')}</span> : t(label)}</button>;
  return (
    <div className="shell">
      <nav className="sidebar" aria-label={t('nav.main')}>
        <div className="brand"><img src="/favicon.svg" alt="" />Impro Wallet</div>
        {TABS.map(([k, Ic, l]) => tabBtn(k, Ic, l, 'side-item'))}
        <button className="btn btn-accent side-add" onClick={() => openSheet('quick')}><I.plus width={20} height={20} /> {t('qa.add')}</button>
      </nav>
      <main className="app">
        {/* Asosiy bo'limlar yopilmaydi, faqat yashiriladi — ro'yxat holati va skroll saqlanadi */}
        {TABS.map(([k, , , C]) => <section key={k} hidden={nav.tab !== k || !!top}><C /></section>)}
        {top && <section key={nav.stack.length + top.v + (top.id || '')}>{View ? View(top) : null}</section>}
      </main>
      <nav className="tabbar" aria-label={t('nav.main')}>
        <div className="tabbar-inner">
          {tb(0, 'tab')}{tb(1, 'tab')}
          <button className="fab" aria-label={t('qa.add')} onClick={() => openSheet('quick')}><I.plus width={28} height={28} /></button>
          {tb(2, 'tab')}{tb(3, 'tab')}{tb(4, 'tab')}
        </div>
      </nav>
    </div>
  );
}
export default function App() { return <AppProvider renderSheet={renderSheet}><Shell /></AppProvider>; }
