// Cliente de avaliação (E2). Não é um aplicativo educacional: grava eventos de atividade sintéticos e os sincroniza
// com o servidor da bancada, comandado pelo roteiro field/android_harness.js. Sem conteúdo pedagógico.
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Linking from 'expo-linking';
import { parseCommand, run } from './src/runner';

export default function App() {
  const [lines, setLines] = useState<string[]>(['Aguardando comando (offlinefirst://run?...)']);
  const [info, setInfo] = useState<string>('');
  const queue = useRef<Promise<void>>(Promise.resolve());
  // hora local do aparelho (antes era UTC, 3 h à frente de Brasília)
  const hhmmss = () => { const d = new Date(); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(x => String(x).padStart(2, '0')).join(':'); };
  const log = (s: string) => setLines(l => [`${hhmmss()} ${s}`, ...l].slice(0, 50));

  // comandos entram numa fila e rodam um de cada vez; antes, um comando que chegasse enquanto o anterior
  // terminava era descartado em silêncio, e o roteiro esperava 10 min pelo resultado
  function handle(url: string | null) {
    if (!url) return;
    const cmd = parseCommand(url); if (!cmd) return;
    queue.current = queue.current.then(async () => {
      if (cmd.info) setInfo(cmd.info); log(`comando: ${cmd.scenario} n=${cmd.n} rate=${cmd.rate}`);
      try { await run(cmd, log); } catch (e) { log('erro: ' + String(e)); }
    });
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
      {info ? <View style={s.prog}><Text style={s.progText}>{info}</Text></View> : null}
      <ScrollView style={s.log}>{lines.map((l, i) => <Text key={i} style={s.line}>{l}</Text>)}</ScrollView>
      <StatusBar style="auto" />
    </View>
  );
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fff', paddingTop: 40 }, head: { padding: 16, borderBottomWidth: 1, borderColor: '#ddd' },
  title: { fontSize: 18, fontWeight: '600' }, sub: { fontSize: 12, color: '#666', marginTop: 4 },
  prog: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#f2f2f2', borderBottomWidth: 1, borderColor: '#ddd' },
  progText: { fontFamily: 'monospace', fontSize: 13 },
  log: { padding: 16 }, line: { fontFamily: 'monospace', fontSize: 12, marginBottom: 4 },
});
