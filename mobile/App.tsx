import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, SafeAreaView, Text, View } from 'react-native';
import { api, ApiError, loadSession, saveSession, setUnauthorizedHandler } from './src/api';
import CustomersScreen from './src/screens/CustomersScreen';
import DetailScreen from './src/screens/DetailScreen';
import FormScreen from './src/screens/FormScreen';
import { HomeScreen, ReportsScreen } from './src/screens/HomeScreen';
import ItemsScreen from './src/screens/ItemsScreen';
import ListScreen from './src/screens/ListScreen';
import LoginScreen from './src/screens/LoginScreen';
import { colors } from './src/theme';
import { dismissFailed, getState, loadStore, resetStore, retryFailed, startMonitor, sync, useStore } from './src/store';
import { Button, Card, Header } from './src/ui';
import type { DocKind, Quotation, User } from './src/types';

type Tab = 'home' | 'quotation' | 'invoice' | 'customers' | 'more';

type Route =
  | { name: 'tabs' }
  | { name: 'detail'; kind: DocKind; id: number }
  | { name: 'form'; kind: DocKind; quotation: Quotation | null }
  | { name: 'items' }
  | { name: 'reports' };

const TABS: { key: Tab; label: string }[] = [
  { key: 'home', label: 'Home' },
  { key: 'quotation', label: 'Quotations' },
  { key: 'invoice', label: 'Invoices' },
  { key: 'customers', label: 'Customers' },
  { key: 'more', label: 'More' },
];

export default function App() {
  const [ready, setReady] = useState(false);
  const [server, setServer] = useState('');
  const [user, setUser] = useState<User | null>(null);
  const [route, setRoute] = useState<Route>({ name: 'tabs' });
  const [tab, setTab] = useState<Tab>('home');

  const store = useStore();

  const doSignOut = async () => {
    await api('POST', '/logout').catch(() => undefined);
    await saveSession(null);
    await resetStore();
    setUser(null);
    setRoute({ name: 'tabs' });
    setTab('home');
  };

  const signOut = () => {
    const waiting = store.ops.length;

    Alert.alert('Sign out?', waiting > 0 ? `${waiting} change${waiting === 1 ? '' : 's'} not yet synced will be lost. Sync first if you are online.` : 'You can sign in again any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: doSignOut },
    ]);
  };

  useEffect(() => {
    // A token the server no longer accepts sends the user back to the login screen.
    setUnauthorizedHandler(() => {
      saveSession(null);
      resetStore();
      setUser(null);
    });

    loadSession().then(async (session) => {
      setServer(session.serverUrl);
      await loadStore();

      if (session.token) {
        try {
          setUser((await api<{ user: User }>('GET', '/me')).user);
        } catch (e) {
          // Without a connection the saved sign-in and the saved data are still used.
          if (e instanceof ApiError && e.status === 0) {
            const saved = getState().snap;
            setUser(saved ? { id: 0, name: 'Offline user', email: '', role: 'sales' } : null);
          }
        }
      }

      setReady(true);
    });
  }, []);

  // Syncs in the background for as long as someone is signed in.
  useEffect(() => {
    if (user) {
      startMonitor();
    }
  }, [user]);

  const backToTabs = () => setRoute({ name: 'tabs' });

  const openDetail = (kind: DocKind, id: number) => {
    setTab(kind);
    setRoute({ name: 'detail', kind, id });
  };

  if (!ready) {
    return <SafeAreaView style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.bg }}><ActivityIndicator /></SafeAreaView>;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#fff' }}>
      <StatusBar style="dark" />
      {!user ? (
        <LoginScreen initialServer={server} onSignedIn={setUser} />
      ) : route.name === 'detail' ? (
        <DetailScreen
          key={`${route.kind}${route.id}`}
          kind={route.kind}
          id={route.id}
          onBack={backToTabs}
          onEdit={(quotation) => setRoute({ name: 'form', kind: route.kind, quotation })}
          onOpenOther={openDetail}
        />
      ) : route.name === 'form' ? (
        <FormScreen
          kind={route.kind}
          quotation={route.quotation}
          onCancel={() => (route.quotation ? openDetail(route.kind, route.quotation.id) : backToTabs())}
          onDone={(id) => openDetail(route.kind, id)}
        />
      ) : route.name === 'items' ? (
        <ItemsScreen onBack={backToTabs} />
      ) : route.name === 'reports' ? (
        <ReportsScreen onBack={backToTabs} onOpen={openDetail} />
      ) : (
        <View style={{ flex: 1 }}>
          <SyncBar />
          <View style={{ flex: 1 }}>
            {tab === 'home' && <HomeScreen name={user.name} onOpen={openDetail} />}
            {(tab === 'quotation' || tab === 'invoice') && (
              <ListScreen key={tab} kind={tab} onOpen={(id) => openDetail(tab, id)} onNew={() => setRoute({ name: 'form', kind: tab, quotation: null })} />
            )}
            {tab === 'customers' && <CustomersScreen />}
            {tab === 'more' && <MoreScreen user={user} onItems={() => setRoute({ name: 'items' })} onReports={() => setRoute({ name: 'reports' })} onSignOut={signOut} />}
          </View>
          <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: '#fff' }}>
            {TABS.map((t) => (
              <Pressable key={t.key} onPress={() => setTab(t.key)} style={{ flex: 1, paddingVertical: 14, alignItems: 'center' }}>
                <Text style={{ fontSize: 12, fontWeight: tab === t.key ? '800' : '500', color: tab === t.key ? colors.primary : colors.muted }}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

function MoreScreen({ user, onItems, onReports, onSignOut }: { user: User; onItems: () => void; onReports: () => void; onSignOut: () => void }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="More" />
      <View style={{ padding: 12, gap: 10 }}>
        <Card>
          <Text style={{ fontWeight: '800', fontSize: 16 }}>{user.name}</Text>
          <Text style={{ color: colors.muted }}>{user.email}  ·  {user.role}</Text>
        </Card>
        <Button title="Sales report" kind="plain" onPress={onReports} />
        <Button title="Products & services" kind="plain" onPress={onItems} />
        <Button title="Sign out" kind="danger" onPress={onSignOut} />
      </View>
    </View>
  );
}

function SyncBar() {
  const s = useStore();
  const waiting = s.ops.length;
  const last = s.lastSync ? new Date(s.lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'never';

  const label = s.syncing
    ? 'Syncing…'
    : !s.online
      ? `Offline · ${waiting} waiting to sync`
      : waiting > 0
        ? `${waiting} waiting to sync`
        : `Synced ${last}`;

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 6, backgroundColor: s.online ? (waiting > 0 ? '#fef3c7' : '#dcfce7') : '#fee2e2' }}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>{label}</Text>
        <Pressable onPress={() => void sync()} disabled={s.syncing} hitSlop={8}>
          <Text style={{ color: colors.primary, fontWeight: '800', opacity: s.syncing ? 0.4 : 1 }}>Sync now</Text>
        </Pressable>
      </View>
      {s.failed.map((f) => (
        <View key={f.id} style={{ backgroundColor: '#fee2e2', paddingHorizontal: 14, paddingVertical: 8 }}>
          <Text style={{ color: '#991b1b', fontWeight: '700' }}>{f.label} was not accepted</Text>
          <Text style={{ color: '#991b1b' }}>{f.error}</Text>
          <View style={{ flexDirection: 'row', gap: 16, marginTop: 4 }}>
            <Text onPress={() => retryFailed(f.id)} style={{ color: colors.primary, fontWeight: '700' }}>Try again</Text>
            <Text onPress={() => dismissFailed(f.id)} style={{ color: colors.muted, fontWeight: '700' }}>Dismiss</Text>
          </View>
        </View>
      ))}
    </View>
  );
}
