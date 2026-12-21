// Cliente de avaliação (E2). Não é um aplicativo educacional: grava eventos de atividade sintéticos e os sincroniza
// com o servidor da bancada, comandado pelo roteiro field/android_harness.js. Sem conteúdo pedagógico.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import { parseCommand, run } from './src/runner';

export default function App() {
  const [lines, setLines] = useState<string[]>(['Aguardando comando (offlinefirst://run?...)']);
  const busy = useRef(false);
  const log = (s: string) => setLines(l => [`${new Date().toISOString().slice(11, 19)} ${s}`, ...l].slice(0, 50));

  async function handle(url: string | null) {
    if (!url || busy.current) return;
    const cmd = parseCommand(url); if (!cmd) return;
    busy.current = true; log(`comando: ${cmd.scenario} n=${cmd.n} rate=${cmd.rate}`);
    try { await run(cmd, log); } catch (e) { log('erro: ' + String(e)); } finally { busy.current = false; }
  }
  useEffect(() => {
    Linking.getInitialURL().then(handle);
    const sub = Linking.addEventListener('url', e => handle(e.url));
    return () => sub.remove();
  }, []);

  return (
    <View style={s.root}>
      <View style={s.head}><Text style={s.title}>Cliente de avaliação offline-first</Text>
        <Text style={s.sub}>Bancada do artigo WTF 2027 · sem conteúdo pedagógico</Text></View>
      <ScrollView style={s.log}>{lines.map((l, i) => <Text key={i} style={s.line}>{l}</Text>)}</ScrollView>
      <StatusBar style="auto" />
    </View>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff', paddingTop: 40 }, head: { padding: 16, borderBottomWidth: 1, borderColor: '#ddd' },
  title: { fontSize: 18, fontWeight: '600' }, sub: { fontSize: 12, color: '#666', marginTop: 4 },
  log: { padding: 16 }, line: { fontFamily: 'monospace', fontSize: 12, marginBottom: 4 },
});
