import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  parsePDF,
  getSchedules,
  createSchedule,
  updateSchedule,
  deleteSchedule,
  clearAllSchedules,
} from '../services/api';
import { useAuth } from '../context/AuthContext';
import ScheduleGrid from '../components/ScheduleGrid';
import toast from 'react-hot-toast';

// ─── Definição de Áreas ───────────────────────────────────────────────────────
const PROJETO_AREAS = [
  'Aerodinamica',
  'Aeroelasticidade',
  'Cargas',
  'Desempenho',
  'Eletrica',
  'Estabilidade e Controle',
  'Gestao e Design',
  'Plantas',
  'Estruturas e Ensaios Estruturais',
];

const FABRICACAO_AREAS = [
  'Fuselagem & Laminação',
  'Cauda',
  'Asa',
];

// Helper para identificar se um membro faz parte da Fabricação
function isFabricacaoSchedule(sc) {
  if (!sc) return false;
  if (sc.liderFabricacao) return true;
  if (sc.areaFabricacao && FABRICACAO_AREAS.includes(sc.areaFabricacao)) return true;
  if (sc.area) {
    const a = sc.area.toLowerCase();
    return (
      a.includes('fuselagem') ||
      a.includes('laminação') ||
      a.includes('laminacao') ||
      a.includes('cauda') ||
      a.includes('asa') ||
      FABRICACAO_AREAS.some((fa) => fa.toLowerCase() === a)
    );
  }
  return false;
}

// Calcula aggregate a partir de uma lista de horários
function buildAggregate(list) {
  const agg = {};
  for (const sc of list) {
    if (!sc.slots) continue;
    for (const slot of sc.slots) {
      const key = `${slot.day}-${slot.hour}`;
      agg[key] = (agg[key] || 0) + 1;
    }
  }
  return { total: list.length, aggregate: agg };
}

function firstName(nome) {
  return nome?.split(' ')[0] ?? nome;
}

// ─── Ícones SVG Limpos e Modernos ─────────────────────────────────────────────
const Icons = {
  Star: ({ size = 14, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  ),
  Leader: ({ size = 14, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
    </svg>
  ),
  Wrench: ({ size = 14, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  ),
  Users: ({ size = 14, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  Upload: ({ size = 16, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" y1="3" x2="12" y2="15" />
    </svg>
  ),
  Search: ({ size = 14, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  Trash: ({ size = 14, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  ),
  Edit: ({ size = 14, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  ),
  Compare: ({ size = 14, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="8" height="16" rx="2" />
      <rect x="14" y="4" width="8" height="16" rx="2" />
    </svg>
  ),
};

export default function SchedulesPage() {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState('geral');
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);

  // Sub-filtros de visão
  const [fabricacaoSubTab, setFabricacaoSubTab] = useState('all'); // 'all' | 'Fuselagem & Laminação' | 'Cauda' | 'Asa'
  const [projetoSubTab, setProjetoSubTab] = useState('all');
  const [memberSearch, setMemberSearch] = useState('');

  // ── Meu Horário / Edição ─────────────────────────────────────
  const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [parsed, setParsed] = useState(null);
  const [editNome, setEditNome] = useState('');
  const [editSemestre, setEditSemestre] = useState('');
  const [editArea, setEditArea] = useState('');
  const [editAreaFabricacao, setEditAreaFabricacao] = useState('');
  const [editCapitao, setEditCapitao] = useState(false);
  const [editLider, setEditLider] = useState(false);
  const [editLiderFabricacao, setEditLiderFabricacao] = useState(false);
  const [editSlots, setEditSlots] = useState([]);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef();

  // ── Comparar ─────────────────────────────────────────────────
  const [compareSelected, setCompareSelected] = useState(new Set());

  function toggleCompare(nome) {
    setCompareSelected((prev) => {
      const next = new Set(prev);
      next.has(nome) ? next.delete(nome) : next.add(nome);
      return next;
    });
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    try {
      const data = await getSchedules();
      setSchedules(data || []);
    } catch {
      toast.error('Erro ao carregar horários');
    } finally {
      setLoading(false);
    }
  }

  // ── Derivados e Grupos ────────────────────────────────────────
  // Grupos principais
  const fabricacaoMembros = useMemo(() => schedules.filter(isFabricacaoSchedule), [schedules]);

  const gestaoCapitania = useMemo(
    () => schedules.filter((sc) => sc.capitao || sc.area === 'Gestao e Design'),
    [schedules]
  );

  const liderancaTotal = useMemo(
    () => schedules.filter((sc) => sc.capitao || sc.lider || sc.liderFabricacao),
    [schedules]
  );

  const presentProjetoAreas = useMemo(() => {
    return PROJETO_AREAS.filter((a) => schedules.some((sc) => sc.area === a));
  }, [schedules]);

  // Aggregates
  const aggGeral = useMemo(() => buildAggregate(schedules), [schedules]);
  const aggLideranca = useMemo(() => buildAggregate(liderancaTotal), [liderancaTotal]);
  const aggGestaoCapitania = useMemo(() => buildAggregate(gestaoCapitania), [gestaoCapitania]);

  // Filtro dinâmico de Fabricação
  const filteredFabricacao = useMemo(() => {
    if (fabricacaoSubTab === 'all') return fabricacaoMembros;
    return fabricacaoMembros.filter(
      (sc) =>
        sc.areaFabricacao === fabricacaoSubTab ||
        sc.area?.toLowerCase().includes(fabricacaoSubTab.toLowerCase().split(' ')[0])
    );
  }, [fabricacaoMembros, fabricacaoSubTab]);

  const aggFabricacao = useMemo(() => buildAggregate(filteredFabricacao), [filteredFabricacao]);

  // Filtro dinâmico de Áreas de Projeto
  const filteredProjeto = useMemo(() => {
    if (projetoSubTab === 'all') {
      return schedules.filter((sc) => sc.area && PROJETO_AREAS.includes(sc.area));
    }
    return schedules.filter((sc) => sc.area === projetoSubTab);
  }, [schedules, projetoSubTab]);

  const aggProjeto = useMemo(() => buildAggregate(filteredProjeto), [filteredProjeto]);

  // Comparação
  const compareList = useMemo(
    () => schedules.filter((sc) => compareSelected.has(sc.nome)),
    [schedules, compareSelected]
  );
  const aggCompare = useMemo(() => buildAggregate(compareList), [compareList]);

  // Membro individual
  const memberSchedule = useMemo(() => {
    if (tab.startsWith('member:')) {
      const name = tab.slice(7);
      return schedules.find((sc) => sc.nome === name) || null;
    }
    return null;
  }, [tab, schedules]);

  // Membros filtrados na busca geral
  const searchFilteredMembers = useMemo(() => {
    if (!memberSearch.trim()) return schedules;
    const q = memberSearch.toLowerCase();
    return schedules.filter(
      (sc) =>
        sc.nome?.toLowerCase().includes(q) ||
        sc.area?.toLowerCase().includes(q) ||
        sc.areaFabricacao?.toLowerCase().includes(q) ||
        sc.semestre?.toLowerCase().includes(q)
    );
  }, [schedules, memberSearch]);

  // ── Upload PDF ────────────────────────────────────────────────
  async function handleFile(file) {
    if (!file || file.type !== 'application/pdf') {
      toast.error('Envie um arquivo PDF válido do comprovante de matrícula');
      return;
    }
    setUploading(true);
    setParsed(null);
    try {
      const result = await parsePDF(file);
      setParsed(result);
      setEditNome(result.nome || '');
      setEditSemestre(result.semestre || '');
      setEditArea('');
      setEditAreaFabricacao('');
      setEditCapitao(false);
      setEditLider(false);
      setEditLiderFabricacao(false);
      setEditSlots(result.slots || []);
      toast.success('Horário extraído com sucesso!');
    } catch {
      toast.error('Não foi possível processar o PDF. Tente outro arquivo.');
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    handleFile(e.dataTransfer.files?.[0]);
  }

  function handleToggleSlot(day, hour) {
    const exists = editSlots.some((s) => s.day === day && s.hour === hour);
    setEditSlots(
      exists
        ? editSlots.filter((s) => !(s.day === day && s.hour === hour))
        : [...editSlots, { day, hour }]
    );
  }

  function handleStartEdit(sc) {
    setEditingId(sc._id);
    setEditNome(sc.nome || '');
    setEditSemestre(sc.semestre || '');
    setEditArea(sc.area || '');
    setEditAreaFabricacao(sc.areaFabricacao || '');
    setEditCapitao(Boolean(sc.capitao));
    setEditLider(Boolean(sc.lider));
    setEditLiderFabricacao(Boolean(sc.liderFabricacao));
    setEditSlots(sc.slots ? [...sc.slots] : []);
    setParsed({ nome: sc.nome, semestre: sc.semestre, slots: sc.slots });
    setTab('meu');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSave() {
    if (!editNome.trim()) {
      toast.error('Informe seu nome completo');
      return;
    }
    if (!editSemestre.trim()) {
      toast.error('Informe o semestre letivo (ex: 2026.1)');
      return;
    }
    if (!editArea && !editAreaFabricacao) {
      toast.error('Selecione ao menos uma Área (Projeto ou Fabricação)');
      return;
    }
    if (editSlots.length === 0) {
      toast.error('Nenhum horário marcado');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        nome: editNome.trim(),
        semestre: editSemestre.trim(),
        area: editArea,
        areaFabricacao: editAreaFabricacao,
        capitao: editCapitao,
        lider: editLider,
        liderFabricacao: editLiderFabricacao,
        slots: editSlots,
      };

      if (editingId) {
        await updateSchedule(editingId, payload);
        toast.success('Horário atualizado com sucesso!');
      } else {
        await createSchedule(payload);
        toast.success('Horário salvo com sucesso!');
      }

      const memberName = editNome.trim();
      handleReset();
      await loadAll();
      setTab(`member:${memberName}`);
    } catch {
      toast.error('Erro ao salvar horário');
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setEditingId(null);
    setParsed(null);
    setEditSlots([]);
    setEditNome('');
    setEditSemestre('');
    setEditArea('');
    setEditAreaFabricacao('');
    setEditCapitao(false);
    setEditLider(false);
    setEditLiderFabricacao(false);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function handleClearAll() {
    if (!window.confirm('Atenção: Deseja realmente remover TODOS os horários cadastrados na equipe?')) return;
    try {
      const r = await clearAllSchedules();
      toast.success(`${r.count || 0} horário(s) removido(s)`);
      setTab('geral');
      await loadAll();
    } catch {
      toast.error('Erro ao limpar horários');
    }
  }

  async function handleDelete(id, nome) {
    if (!window.confirm(`Tem certeza que deseja remover o horário de ${nome}?`)) return;
    try {
      await deleteSchedule(id);
      toast.success('Horário removido com sucesso!');
      if (editingId === id) handleReset();
      if (tab === `member:${nome}`) setTab('geral');
      await loadAll();
    } catch {
      toast.error('Erro ao remover horário');
    }
  }

  // ─── Render Principal ──────────────────────────────────────────
  return (
    <div style={styles.page}>
      {/* ── Top Bar / Header ── */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Horários e Disponibilidade</h1>
          <p style={styles.subtitle}>
            Grade horária da Microraptor Aerodesign para planejamento de reuniões e fabricação
          </p>
        </div>

        <div style={styles.headerActions}>
          {isAdmin && schedules.length > 0 && (
            <button style={styles.clearBtn} onClick={handleClearAll}>
              <Icons.Trash size={13} />
              Limpar Todos os Horários
            </button>
          )}
        </div>
      </div>

      {/* ── Barra de Navegação de Abas Moderna ── */}
      <div style={styles.tabNavWrapper}>
        <div style={styles.tabNav}>
          <NavTab id="geral" active={tab} onClick={setTab} label="Visão Geral" />
          
          <NavTab
            id="meu"
            active={tab}
            onClick={setTab}
            label={editingId ? 'Editar Horário' : '+ Meu Horário'}
            highlight={!editingId}
          />

          <NavTab
            id="comparar"
            active={tab}
            onClick={setTab}
            label="Comparar"
            badge={compareSelected.size > 0 ? compareSelected.size : null}
          />

          <div style={styles.navDivider} />

          <NavTab
            id="fabricacao"
            active={tab}
            onClick={setTab}
            icon={<Icons.Wrench size={14} color="#f97316" />}
            label="Fabricação"
            badge={fabricacaoMembros.length}
          />

          <NavTab
            id="lideranca"
            active={tab}
            onClick={setTab}
            icon={<Icons.Leader size={14} color="#a78bfa" />}
            label="Liderança & Capitania"
            badge={liderancaTotal.length}
          />

          <NavTab
            id="projetos"
            active={tab}
            onClick={setTab}
            label="Áreas de Projeto"
          />

          <NavTab
            id="membros"
            active={tab}
            onClick={setTab}
            label="Membros"
            badge={schedules.length}
          />
        </div>
      </div>

      {/* ══ 1. VISÃO GERAL ════════════════════════════════════════ */}
      {tab === 'geral' && (
        <div style={styles.section}>
          <div style={styles.summaryBar}>
            <div style={styles.statCard}>
              <span style={styles.statLabel}>Total Cadastrados</span>
              <span style={styles.statValue}>{schedules.length} membros</span>
            </div>
            <div style={styles.statCard}>
              <span style={styles.statLabel}>Fabricação</span>
              <span style={styles.statValue}>{fabricacaoMembros.length} membros</span>
            </div>
            <div style={styles.statCard}>
              <span style={styles.statLabel}>Liderança & Capitães</span>
              <span style={styles.statValue}>{liderancaTotal.length} membros</span>
            </div>
          </div>

          {loading ? (
            <div style={styles.loadingBox}>Carregando disponibilidade da equipe...</div>
          ) : schedules.length === 0 ? (
            <div style={styles.emptyCard}>
              <Icons.Users size={32} color="#666" />
              <p style={styles.emptyTitle}>Nenhum horário cadastrado no momento</p>
              <p style={styles.emptySubtitle}>
                Clique na aba "+ Meu Horário" para anexar o comprovante de matrícula em PDF.
              </p>
            </div>
          ) : (
            <div style={styles.card}>
              <div style={styles.cardHeader}>
                <div>
                  <h2 style={styles.cardTitle}>Disponibilidade Geral da Equipe</h2>
                  <p style={styles.cardDesc}>
                    Mapa térmico consolidado com todos os membros ativos.
                  </p>
                </div>
              </div>
              <ScheduleGrid mode="aggregate" aggregate={aggGeral.aggregate} total={aggGeral.total} />
            </div>
          )}

          {/* Lista de Gestão e Ações Rápidas */}
          {schedules.length > 0 && (
            <div style={{ ...styles.card, marginTop: '24px' }}>
              <div style={styles.cardHeader}>
                <div>
                  <h3 style={styles.cardTitle}>Gerenciar Horários da Equipe</h3>
                  <p style={styles.cardDesc}>
                    Clique no nome para visualizar a grade individual ou edite/exclua os registros.
                  </p>
                </div>
                <div style={styles.searchBox}>
                  <Icons.Search size={14} color="#888" />
                  <input
                    style={styles.searchInput}
                    placeholder="Filtrar por nome, área ou semestre..."
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                  />
                </div>
              </div>

              <div style={styles.memberListGrid}>
                {searchFilteredMembers.map((sc) => (
                  <div key={sc._id} style={styles.memberRow}>
                    <div
                      style={styles.memberRowInfo}
                      onClick={() => setTab(`member:${sc.nome}`)}
                      title="Ver grade individual"
                    >
                      <span style={styles.memberNameText}>{sc.nome}</span>
                      <div style={styles.badgeGroup}>
                        {sc.semestre && <span style={styles.tagSem}>{sc.semestre}</span>}
                        {sc.area && <span style={styles.tagArea}>{sc.area}</span>}
                        {sc.areaFabricacao && (
                          <span style={styles.tagFabArea}>{sc.areaFabricacao}</span>
                        )}
                        {sc.capitao && (
                          <span style={styles.tagCap}>
                            <Icons.Star size={11} /> Capitão
                          </span>
                        )}
                        {sc.lider && !sc.capitao && (
                          <span style={styles.tagLid}>
                            <Icons.Leader size={11} /> Líder Área
                          </span>
                        )}
                        {sc.liderFabricacao && (
                          <span style={styles.tagFabLid}>
                            <Icons.Wrench size={11} /> Líder Fabricação
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={styles.memberRowActions}>
                      <button
                        style={styles.actionBtn}
                        onClick={() => handleStartEdit(sc)}
                        title="Editar horário"
                      >
                        <Icons.Edit size={13} />
                        Editar
                      </button>
                      <button
                        style={{ ...styles.actionBtn, ...styles.actionBtnDelete }}
                        onClick={() => handleDelete(sc._id, sc.nome)}
                        title="Remover horário"
                      >
                        <Icons.Trash size={13} />
                        Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══ 2. GRUPO DE FABRICAÇÃO ════════════════════════════════ */}
      {tab === 'fabricacao' && (
        <div style={styles.section}>
          <div style={styles.card}>
            <div style={styles.cardHeaderFlex}>
              <div>
                <div style={styles.titleWithIcon}>
                  <Icons.Wrench size={18} color="#f97316" />
                  <h2 style={styles.cardTitle}>Setor de Fabricação</h2>
                </div>
                <p style={styles.cardDesc}>
                  Fuselagem & Laminação, Cauda e Asa — Horários livres para montagem e oficina.
                </p>
              </div>
              <span style={styles.counterBadge}>
                {filteredFabricacao.length} membro(s)
              </span>
            </div>

            {/* Sub-filtros para Fabricação */}
            <div style={styles.pillsRow}>
              <button
                style={{
                  ...styles.pillBtn,
                  ...(fabricacaoSubTab === 'all' ? styles.pillBtnActive : {}),
                }}
                onClick={() => setFabricacaoSubTab('all')}
              >
                Toda a Fabricação ({fabricacaoMembros.length})
              </button>
              {FABRICACAO_AREAS.map((fa) => {
                const count = fabricacaoMembros.filter(
                  (sc) =>
                    sc.areaFabricacao === fa ||
                    sc.area?.toLowerCase().includes(fa.toLowerCase().split(' ')[0])
                ).length;
                return (
                  <button
                    key={fa}
                    style={{
                      ...styles.pillBtn,
                      ...(fabricacaoSubTab === fa ? styles.pillBtnActive : {}),
                    }}
                    onClick={() => setFabricacaoSubTab(fa)}
                  >
                    {fa} ({count})
                  </button>
                );
              })}
            </div>

            {/* Chips de membros na fabricação */}
            <div style={styles.chipsContainer}>
              {filteredFabricacao.map((sc) => (
                <div
                  key={sc._id}
                  style={styles.chipInteractive}
                  onClick={() => setTab(`member:${sc.nome}`)}
                >
                  <span style={{ fontWeight: 600 }}>{sc.nome}</span>
                  {sc.area && <span style={styles.chipSubText}>· {sc.area}</span>}
                  {sc.areaFabricacao && (
                    <span style={styles.tagFabAreaSmall}>{sc.areaFabricacao}</span>
                  )}
                  {sc.liderFabricacao && (
                    <span style={styles.tagFabLidSmall}>Líder Fab.</span>
                  )}
                  {sc.capitao && <span style={styles.tagCapSmall}>Capitão</span>}
                </div>
              ))}
            </div>

            {aggFabricacao.total > 0 ? (
              <ScheduleGrid
                mode="aggregate"
                aggregate={aggFabricacao.aggregate}
                total={aggFabricacao.total}
              />
            ) : (
              <div style={styles.emptyCard}>
                <p style={styles.emptySubtitle}>Nenhum membro encontrado nesta categoria de fabricação.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ 3. LIDERANÇA & CAPITANIA ═════════════════════════════ */}
      {tab === 'lideranca' && (
        <div style={styles.section}>
          <div style={styles.card}>
            <div style={styles.cardHeaderFlex}>
              <div>
                <div style={styles.titleWithIcon}>
                  <Icons.Leader size={18} color="#a78bfa" />
                  <h2 style={styles.cardTitle}>Liderança & Capitania</h2>
                </div>
                <p style={styles.cardDesc}>
                  Reuniões estratégicas: Capitães, Líderes de Projeto e Líderes de Fabricação.
                </p>
              </div>
              <span style={styles.counterBadge}>
                {liderancaTotal.length} líder(es)
              </span>
            </div>

            <div style={styles.chipsContainer}>
              {liderancaTotal.map((sc) => (
                <div
                  key={sc._id}
                  style={styles.chipInteractive}
                  onClick={() => setTab(`member:${sc.nome}`)}
                >
                  <span style={{ fontWeight: 600 }}>{sc.nome}</span>
                  {sc.area && <span style={styles.chipSubText}>· {sc.area}</span>}
                  {sc.capitao && (
                    <span style={styles.tagCapSmall}>
                      <Icons.Star size={10} /> Capitão
                    </span>
                  )}
                  {sc.lider && !sc.capitao && (
                    <span style={styles.tagLidSmall}>
                      <Icons.Leader size={10} /> Líder Área
                    </span>
                  )}
                  {sc.liderFabricacao && (
                    <span style={styles.tagFabLidSmall}>
                      <Icons.Wrench size={10} /> Líder Fab.
                    </span>
                  )}
                </div>
              ))}
            </div>

            {aggLideranca.total > 0 ? (
              <ScheduleGrid
                mode="aggregate"
                aggregate={aggLideranca.aggregate}
                total={aggLideranca.total}
              />
            ) : (
              <div style={styles.emptyCard}>
                <p style={styles.emptySubtitle}>Nenhum líder ou capitão cadastrado com horário.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ 4. ÁREAS DE PROJETO ══════════════════════════════════ */}
      {tab === 'projetos' && (
        <div style={styles.section}>
          <div style={styles.card}>
            <div style={styles.cardHeaderFlex}>
              <div>
                <h2 style={styles.cardTitle}>Áreas de Projeto</h2>
                <p style={styles.cardDesc}>
                  Filtre por cada subsistema para alinhar reuniões de projeto aeronáutico.
                </p>
              </div>
              <span style={styles.counterBadge}>
                {filteredProjeto.length} membro(s)
              </span>
            </div>

            <div style={styles.pillsRow}>
              <button
                style={{
                  ...styles.pillBtn,
                  ...(projetoSubTab === 'all' ? styles.pillBtnActive : {}),
                }}
                onClick={() => setProjetoSubTab('all')}
              >
                Todas as Áreas
              </button>
              {presentProjetoAreas.map((area) => {
                const count = schedules.filter((sc) => sc.area === area).length;
                return (
                  <button
                    key={area}
                    style={{
                      ...styles.pillBtn,
                      ...(projetoSubTab === area ? styles.pillBtnActive : {}),
                    }}
                    onClick={() => setProjetoSubTab(area)}
                  >
                    {area} ({count})
                  </button>
                );
              })}
            </div>

            <div style={styles.chipsContainer}>
              {filteredProjeto.map((sc) => (
                <div
                  key={sc._id}
                  style={styles.chipInteractive}
                  onClick={() => setTab(`member:${sc.nome}`)}
                >
                  <span style={{ fontWeight: 600 }}>{sc.nome}</span>
                  {sc.area && <span style={styles.chipSubText}>· {sc.area}</span>}
                  {sc.capitao && <span style={styles.tagCapSmall}>Capitão</span>}
                  {sc.lider && !sc.capitao && <span style={styles.tagLidSmall}>Líder</span>}
                </div>
              ))}
            </div>

            {aggProjeto.total > 0 ? (
              <ScheduleGrid
                mode="aggregate"
                aggregate={aggProjeto.aggregate}
                total={aggProjeto.total}
              />
            ) : (
              <div style={styles.emptyCard}>
                <p style={styles.emptySubtitle}>Nenhum horário cadastrado nesta área de projeto.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ 5. COMPARAR MEMBROS ══════════════════════════════════ */}
      {tab === 'comparar' && (
        <div style={styles.section}>
          <div style={styles.card}>
            <div style={styles.cardHeader}>
              <div>
                <div style={styles.titleWithIcon}>
                  <Icons.Compare size={18} color="#3b82f6" />
                  <h2 style={styles.cardTitle}>Comparador de Disponibilidade</h2>
                </div>
                <p style={styles.cardDesc}>
                  Selecione dois ou mais membros abaixo para visualizar quando todos estão livres simultaneamente.
                </p>
              </div>
            </div>

            <div style={styles.chipsContainer}>
              {schedules.map((sc) => {
                const isSelected = compareSelected.has(sc.nome);
                return (
                  <button
                    key={sc._id}
                    onClick={() => toggleCompare(sc.nome)}
                    style={{
                      ...styles.selectableChip,
                      ...(isSelected ? styles.selectableChipActive : {}),
                    }}
                  >
                    <span>{sc.nome}</span>
                    {sc.area && (
                      <span style={{ opacity: 0.7, fontSize: '11px' }}>· {sc.area}</span>
                    )}
                  </button>
                );
              })}
            </div>

            {compareSelected.size === 0 ? (
              <div style={styles.emptyCard}>
                <p style={styles.emptySubtitle}>
                  Selecione pelo menos 2 membros acima para ver os horários em comum.
                </p>
              </div>
            ) : compareSelected.size === 1 ? (
              <div style={styles.emptyCard}>
                <p style={styles.emptySubtitle}>
                  Selecione mais um membro para iniciar a comparação cruzada.
                </p>
              </div>
            ) : (
              <div style={{ marginTop: '20px' }}>
                <div style={styles.compareHeader}>
                  <span style={styles.compareTitle}>
                    {Array.from(compareSelected).map((n) => firstName(n)).join(' + ')}
                  </span>
                  <span style={styles.counterBadge}>
                    {compareSelected.size} pessoas selecionadas
                  </span>
                </div>
                <ScheduleGrid
                  mode="aggregate"
                  aggregate={aggCompare.aggregate}
                  total={aggCompare.total}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ 6. ABA MEMBROS (LISTA DIRETA) ═════════════════════════ */}
      {tab === 'membros' && (
        <div style={styles.section}>
          <div style={styles.card}>
            <div style={styles.cardHeaderFlex}>
              <div>
                <h2 style={styles.cardTitle}>Membros Cadastrados</h2>
                <p style={styles.cardDesc}>
                  Selecione um membro para visualizar sua grade individual completa.
                </p>
              </div>
              <div style={styles.searchBox}>
                <Icons.Search size={14} color="#888" />
                <input
                  style={styles.searchInput}
                  placeholder="Buscar membro..."
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                />
              </div>
            </div>

            <div style={styles.memberGridCards}>
              {searchFilteredMembers.map((sc) => (
                <div
                  key={sc._id}
                  style={styles.memberCardTile}
                  onClick={() => setTab(`member:${sc.nome}`)}
                >
                  <div style={styles.memberCardHeader}>
                    <span style={styles.memberCardName}>{sc.nome}</span>
                    <span style={styles.slotCountBadge}>{sc.slots?.length || 0} slots</span>
                  </div>
                  <div style={styles.badgeGroup}>
                    {sc.semestre && <span style={styles.tagSem}>{sc.semestre}</span>}
                    {sc.area && <span style={styles.tagArea}>{sc.area}</span>}
                    {sc.areaFabricacao && (
                      <span style={styles.tagFabArea}>{sc.areaFabricacao}</span>
                    )}
                    {sc.capitao && <span style={styles.tagCap}>Capitão</span>}
                    {sc.lider && !sc.capitao && <span style={styles.tagLid}>Líder</span>}
                    {sc.liderFabricacao && (
                      <span style={styles.tagFabLid}>Líder Fabricação</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ══ 7. MEU HORÁRIO / CADASTRO / EDIÇÃO ═════════════════════ */}
      {tab === 'meu' && (
        <div style={styles.section}>
          {!parsed ? (
            <div style={styles.uploadCard}>
              <h2 style={styles.uploadTitle}>
                {editingId ? 'Substituir Comprovante de Matrícula' : 'Cadastre ou Atualize seu Horário'}
              </h2>
              <p style={styles.uploadDesc}>
                Envie o PDF do seu Comprovante de Matrícula emitido pelo SIGA / Portal Acadêmico da UFJF.
                O sistema lê e extrai sua grade automaticamente.
              </p>

              <div
                style={{
                  ...styles.dropZone,
                  ...(uploading ? styles.dropZoneLoading : {}),
                }}
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                onClick={() => !uploading && fileRef.current?.click()}
              >
                {uploading ? (
                  <div style={styles.spinWrap}>
                    <span style={styles.spinner} />
                    <p style={styles.spinText}>Processando e extraindo horários do PDF...</p>
                  </div>
                ) : (
                  <>
                    <div style={styles.uploadIconWrapper}>
                      <Icons.Upload size={28} color="#a80303" />
                    </div>
                    <p style={styles.dropText}>Arraste o PDF aqui ou clique para selecionar</p>
                    <p style={styles.dropSub}>Comprovante_Matricula.pdf</p>
                  </>
                )}
              </div>

              <div style={{ marginTop: '16px', textAlign: 'center' }}>
                <span style={{ color: '#888', fontSize: '12px', marginRight: '8px' }}>ou se preferir:</span>
                <button
                  type="button"
                  style={{
                    background: 'transparent',
                    border: '1px solid #333',
                    color: '#e5e5e5',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    cursor: 'pointer',
                    fontWeight: 500,
                  }}
                  onClick={() => {
                    setParsed({ nome: '', semestre: '2026.1', slots: [] });
                    setEditNome('');
                    setEditSemestre('2026.1');
                    setEditSlots([]);
                  }}
                >
                  + Preencher Grade Manualmente
                </button>
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="application/pdf"
                style={{ display: 'none' }}
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
            </div>
          ) : (
            <div style={styles.card}>
              <div style={styles.cardHeaderFlex}>
                <div>
                  <h2 style={styles.cardTitle}>
                    {editingId ? `Editando Horário: ${editNome}` : 'Grade Extraída do PDF'}
                  </h2>
                  <p style={styles.cardDesc}>
                    Confira seus dados, áreas e clique nas células abaixo caso precise fazer algum ajuste manual.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    style={styles.btnSecondary}
                    onClick={() => fileRef.current?.click()}
                  >
                    Substituir PDF
                  </button>
                  <button
                    type="button"
                    style={{ ...styles.btnSecondary, color: '#ef4444' }}
                    onClick={handleReset}
                  >
                    Limpar / Cancelar
                  </button>
                </div>
              </div>

              {/* Form Grid */}
              <div style={styles.formGrid}>
                <div style={styles.fieldGroup}>
                  <label style={styles.fieldLabel}>Nome Completo *</label>
                  <input
                    style={styles.input}
                    value={editNome}
                    onChange={(e) => setEditNome(e.target.value)}
                    placeholder="Ex: Carlos Eduardo Silva"
                  />
                </div>

                <div style={styles.fieldGroup}>
                  <label style={styles.fieldLabel}>Semestre Letivo *</label>
                  <input
                    style={styles.input}
                    value={editSemestre}
                    onChange={(e) => setEditSemestre(e.target.value)}
                    placeholder="Ex: 2026.1"
                  />
                </div>

                <div style={styles.fieldGroup}>
                  <label style={styles.fieldLabel}>Área Principal (Projeto / Gestão)</label>
                  <select
                    style={styles.select}
                    value={editArea}
                    onChange={(e) => setEditArea(e.target.value)}
                  >
                    <option value="">Selecione a área (opcional se for apenas Fabricação)</option>
                    {PROJETO_AREAS.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={styles.fieldGroup}>
                  <label style={styles.fieldLabel}>Área de Fabricação (Fuselagem, Cauda ou Asa)</label>
                  <select
                    style={styles.select}
                    value={editAreaFabricacao}
                    onChange={(e) => setEditAreaFabricacao(e.target.value)}
                  >
                    <option value="">Nenhuma (Não atua na Fabricação)</option>
                    {FABRICACAO_AREAS.map((fa) => (
                      <option key={fa} value={fa}>
                        {fa}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Switches de Liderança Modernos */}
              <div style={styles.rolesSection}>
                <span style={styles.rolesSectionTitle}>Funções de Liderança e Capitania</span>
                <div style={styles.rolesGrid}>
                  <ToggleCard
                    title="Capitão da Equipe"
                    desc="Membro da capitania"
                    value={editCapitao}
                    onChange={setEditCapitao}
                    icon={<Icons.Star size={16} color="#f59e0b" />}
                  />
                  <ToggleCard
                    title="Líder de Área"
                    desc="Liderança de projeto"
                    value={editLider}
                    onChange={setEditLider}
                    icon={<Icons.Leader size={16} color="#a78bfa" />}
                  />
                  <ToggleCard
                    title="Líder de Fabricação"
                    desc="Liderança de oficina/fabricação"
                    value={editLiderFabricacao}
                    onChange={setEditLiderFabricacao}
                    icon={<Icons.Wrench size={16} color="#f97316" />}
                  />
                </div>
              </div>

              {/* Grade Interativa */}
              <div style={{ marginTop: '24px' }}>
                <p style={styles.gridHintText}>
                  Células azuis representam horários com aula/compromisso. Clique para alternar.
                </p>
                <ScheduleGrid
                  mode="individual"
                  slots={editSlots}
                  editable
                  onToggle={handleToggleSlot}
                />
              </div>

              {/* Botão Salvar */}
              <div style={styles.saveBar}>
                <span style={styles.slotCountText}>
                  {editSlots.length} horário(s) ocupado(s) na semana
                </span>
                <button
                  style={styles.btnPrimary}
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving ? 'Salvando...' : editingId ? 'Salvar Alterações' : 'Salvar Meu Horário'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══ 8. VISÃO INDIVIDUAL DE MEMBRO ═════════════════════════ */}
      {memberSchedule && (
        <div style={styles.section}>
          <div style={styles.card}>
            <div style={styles.cardHeaderFlex}>
              <div>
                <div style={styles.memberNameHeader}>
                  <h2 style={styles.cardTitle}>{memberSchedule.nome}</h2>
                </div>
                <div style={{ ...styles.badgeGroup, marginTop: '8px' }}>
                  {memberSchedule.semestre && (
                    <span style={styles.tagSem}>{memberSchedule.semestre}</span>
                  )}
                  {memberSchedule.area && (
                    <span style={styles.tagArea}>{memberSchedule.area}</span>
                  )}
                  {memberSchedule.areaFabricacao && (
                    <span style={styles.tagFabArea}>{memberSchedule.areaFabricacao}</span>
                  )}
                  {memberSchedule.capitao && (
                    <span style={styles.tagCap}>
                      <Icons.Star size={11} /> Capitão
                    </span>
                  )}
                  {memberSchedule.lider && !memberSchedule.capitao && (
                    <span style={styles.tagLid}>
                      <Icons.Leader size={11} /> Líder de Área
                    </span>
                  )}
                  {memberSchedule.liderFabricacao && (
                    <span style={styles.tagFabLid}>
                      <Icons.Wrench size={11} /> Líder de Fabricação
                    </span>
                  )}
                  <span style={styles.tagSlot}>
                    {memberSchedule.slots?.length || 0} horários ocupados
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  style={styles.btnSecondary}
                  onClick={() => handleStartEdit(memberSchedule)}
                >
                  <Icons.Edit size={13} />
                  Editar Horário
                </button>
                <button
                  style={{ ...styles.btnSecondary, color: '#ef4444' }}
                  onClick={() => handleDelete(memberSchedule._id, memberSchedule.nome)}
                >
                  <Icons.Trash size={13} />
                  Excluir Horário
                </button>
              </div>
            </div>

            <div style={{ marginTop: '16px' }}>
              <ScheduleGrid mode="individual" slots={memberSchedule.slots || []} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Componentes Auxiliares ───────────────────────────────────────────────────

function NavTab({ id, active, onClick, label, icon, badge, highlight }) {
  const isActive = active === id;
  return (
    <button
      onClick={() => onClick(id)}
      style={{
        ...styles.tabButton,
        ...(isActive ? styles.tabButtonActive : {}),
        ...(highlight && !isActive ? styles.tabButtonHighlight : {}),
      }}
    >
      {icon && <span style={styles.tabIcon}>{icon}</span>}
      <span>{label}</span>
      {badge !== null && badge !== undefined && (
        <span
          style={{
            ...styles.tabBadge,
            ...(isActive ? styles.tabBadgeActive : {}),
          }}
        >
          {badge}
        </span>
      )}
    </button>
  );
}

function ToggleCard({ title, desc, value, onChange, icon }) {
  return (
    <div
      style={{
        ...styles.toggleCard,
        ...(value ? styles.toggleCardActive : {}),
      }}
      onClick={() => onChange(!value)}
    >
      <div style={styles.toggleCardHeader}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {icon}
          <span style={styles.toggleCardTitle}>{title}</span>
        </div>
        <div
          style={{
            ...styles.switchTrack,
            backgroundColor: value ? '#a80303' : 'rgba(255, 255, 255, 0.15)',
          }}
        >
          <div
            style={{
              ...styles.switchThumb,
              transform: value ? 'translateX(18px)' : 'translateX(2px)',
            }}
          />
        </div>
      </div>
      <p style={styles.toggleCardDesc}>{desc}</p>
    </div>
  );
}

// ─── Estilos Modernos e Responsivos (Clean Dark Mode) ─────────────────────────

const styles = {
  page: {
    padding: 'clamp(14px, 3vw, 28px) clamp(14px, 4vw, 32px)',
    maxWidth: '1200px',
    margin: '0 auto',
    width: '100%',
    minWidth: 0,
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '16px',
    marginBottom: '24px',
    flexWrap: 'wrap',
  },
  title: {
    fontSize: 'clamp(20px, 3.5vw, 26px)',
    fontWeight: 700,
    color: '#ffffff',
    letterSpacing: '-0.02em',
    margin: 0,
  },
  subtitle: {
    fontSize: '14px',
    color: '#a3a3a3',
    marginTop: '6px',
    margin: 0,
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  clearBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: 'transparent',
    border: '1px solid rgba(239, 68, 68, 0.4)',
    color: '#ef4444',
    borderRadius: '8px',
    padding: '8px 14px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
  },

  // ── Tabs ──
  tabNavWrapper: {
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
    marginBottom: '24px',
  },
  tabNav: {
    display: 'flex',
    gap: '4px',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    WebkitOverflowScrolling: 'touch',
    paddingBottom: '2px',
  },
  navDivider: {
    width: '1px',
    height: '24px',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    margin: 'auto 6px',
    flexShrink: 0,
  },
  tabButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: 'transparent',
    border: 'none',
    borderBottom: '2px solid transparent',
    padding: '10px 14px',
    fontSize: '13px',
    fontWeight: 500,
    color: '#888888',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    transition: 'all 0.15s ease',
  },
  tabButtonActive: {
    color: '#ffffff',
    borderBottomColor: '#a80303',
    fontWeight: 700,
  },
  tabButtonHighlight: {
    color: '#ef4444',
  },
  tabIcon: {
    display: 'inline-flex',
    alignItems: 'center',
  },
  tabBadge: {
    fontSize: '11px',
    fontWeight: 700,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    color: '#a3a3a3',
    padding: '2px 7px',
    borderRadius: '12px',
  },
  tabBadgeActive: {
    backgroundColor: 'rgba(168, 3, 3, 0.25)',
    color: '#f87171',
  },

  // ── Layout e Cards ──
  section: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  card: {
    backgroundColor: '#141414',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '12px',
    padding: 'clamp(14px, 2.5vw, 24px)',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '12px',
    marginBottom: '18px',
    flexWrap: 'wrap',
  },
  cardHeaderFlex: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '18px',
    flexWrap: 'wrap',
  },
  cardTitle: {
    fontSize: '17px',
    fontWeight: 700,
    color: '#ffffff',
    margin: 0,
  },
  cardDesc: {
    fontSize: '13px',
    color: '#888888',
    marginTop: '4px',
    margin: 0,
  },
  titleWithIcon: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  counterBadge: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#a3a3a3',
    backgroundColor: '#1f1f1f',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    padding: '4px 12px',
    borderRadius: '16px',
  },

  // ── Estatísticas no topo ──
  summaryBar: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '12px',
  },
  statCard: {
    backgroundColor: '#141414',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '10px',
    padding: '14px 18px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  statLabel: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#888888',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  statValue: {
    fontSize: '16px',
    fontWeight: 700,
    color: '#ffffff',
  },

  // ── Sub-Filtros / Pills ──
  pillsRow: {
    display: 'flex',
    gap: '8px',
    overflowX: 'auto',
    scrollbarWidth: 'none',
    margin: '14px 0',
  },
  pillBtn: {
    backgroundColor: '#1c1c1c',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    color: '#a3a3a3',
    borderRadius: '20px',
    padding: '6px 14px',
    fontSize: '12px',
    fontWeight: 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    transition: 'all 0.12s ease',
  },
  pillBtnActive: {
    backgroundColor: '#a80303',
    borderColor: '#a80303',
    color: '#ffffff',
    fontWeight: 700,
  },

  // ── Chips de membros ──
  chipsContainer: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    marginBottom: '18px',
  },
  chipInteractive: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: '#1a1a1a',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '20px',
    padding: '5px 12px',
    fontSize: '12px',
    color: '#e5e5e5',
    cursor: 'pointer',
    transition: 'background-color 0.12s ease, border-color 0.12s ease',
  },
  chipSubText: {
    color: '#888888',
    fontSize: '11px',
  },

  // ── Comparar Chips ──
  selectableChip: {
    borderRadius: '20px',
    padding: '6px 14px',
    fontSize: '12px',
    backgroundColor: '#1a1a1a',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    color: '#888888',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    transition: 'all 0.12s ease',
  },
  selectableChipActive: {
    backgroundColor: '#a80303',
    borderColor: '#a80303',
    color: '#ffffff',
    fontWeight: 700,
  },
  compareHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '14px',
    flexWrap: 'wrap',
    gap: '8px',
  },
  compareTitle: {
    fontSize: '15px',
    fontWeight: 700,
    color: '#ffffff',
  },

  // ── Badges e Tags Limpas ──
  badgeGroup: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
    alignItems: 'center',
  },
  tagSem: {
    fontSize: '11px',
    fontWeight: 600,
    color: '#60a5fa',
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    padding: '2px 8px',
    borderRadius: '6px',
  },
  tagArea: {
    fontSize: '11px',
    fontWeight: 600,
    color: '#34d399',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    padding: '2px 8px',
    borderRadius: '6px',
  },
  tagFabArea: {
    fontSize: '11px',
    fontWeight: 600,
    color: '#fb923c',
    backgroundColor: 'rgba(249, 115, 22, 0.14)',
    padding: '2px 8px',
    borderRadius: '6px',
  },
  tagCap: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '11px',
    fontWeight: 700,
    color: '#facc15',
    backgroundColor: 'rgba(234, 179, 8, 0.14)',
    padding: '2px 8px',
    borderRadius: '6px',
  },
  tagLid: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '11px',
    fontWeight: 700,
    color: '#c084fc',
    backgroundColor: 'rgba(168, 85, 247, 0.14)',
    padding: '2px 8px',
    borderRadius: '6px',
  },
  tagFabLid: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '11px',
    fontWeight: 700,
    color: '#fdba74',
    backgroundColor: 'rgba(249, 115, 22, 0.2)',
    padding: '2px 8px',
    borderRadius: '6px',
  },
  tagSlot: {
    fontSize: '11px',
    color: '#888888',
  },

  tagFabAreaSmall: {
    fontSize: '10px',
    fontWeight: 600,
    color: '#fb923c',
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
    padding: '1px 6px',
    borderRadius: '4px',
  },
  tagFabLidSmall: {
    fontSize: '10px',
    fontWeight: 700,
    color: '#fdba74',
    backgroundColor: 'rgba(249, 115, 22, 0.25)',
    padding: '1px 6px',
    borderRadius: '4px',
  },
  tagCapSmall: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    fontSize: '10px',
    fontWeight: 700,
    color: '#facc15',
    backgroundColor: 'rgba(234, 179, 8, 0.15)',
    padding: '1px 6px',
    borderRadius: '4px',
  },
  tagLidSmall: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '3px',
    fontSize: '10px',
    fontWeight: 700,
    color: '#c084fc',
    backgroundColor: 'rgba(168, 85, 247, 0.15)',
    padding: '1px 6px',
    borderRadius: '4px',
  },

  // ── Lista de Gerenciamento ──
  searchBox: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#1f1f1f',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '8px',
    padding: '6px 12px',
    minWidth: '240px',
  },
  searchInput: {
    backgroundColor: 'transparent',
    border: 'none',
    color: '#ffffff',
    fontSize: '13px',
    width: '100%',
    outline: 'none',
  },
  memberListGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  memberRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    backgroundColor: '#181818',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    borderRadius: '8px',
    padding: '10px 14px',
    flexWrap: 'wrap',
  },
  memberRowInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    flexWrap: 'wrap',
    cursor: 'pointer',
  },
  memberNameText: {
    fontSize: '14px',
    fontWeight: 600,
    color: '#ffffff',
  },
  memberRowActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  actionBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '6px',
    color: '#cccccc',
    fontSize: '12px',
    fontWeight: 500,
    padding: '5px 10px',
    cursor: 'pointer',
    transition: 'all 0.12s ease',
  },
  actionBtnDelete: {
    color: '#ef4444',
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },

  // ── Grid Cards de Membros (Aba Membros) ──
  memberGridCards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
    gap: '12px',
  },
  memberCardTile: {
    backgroundColor: '#181818',
    border: '1px solid rgba(255, 255, 255, 0.06)',
    borderRadius: '10px',
    padding: '14px',
    cursor: 'pointer',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    transition: 'border-color 0.15s ease, transform 0.15s ease',
  },
  memberCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '8px',
  },
  memberCardName: {
    fontSize: '14px',
    fontWeight: 700,
    color: '#ffffff',
  },
  slotCountBadge: {
    fontSize: '11px',
    color: '#888888',
    backgroundColor: '#222222',
    padding: '2px 6px',
    borderRadius: '4px',
  },

  // ── Formulário e Upload ──
  uploadCard: {
    backgroundColor: '#141414',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '12px',
    padding: 'clamp(20px, 4vw, 36px)',
    maxWidth: '640px',
    margin: '0 auto',
    width: '100%',
    textAlign: 'center',
  },
  uploadTitle: {
    fontSize: '18px',
    fontWeight: 700,
    color: '#ffffff',
    margin: '0 0 8px',
  },
  uploadDesc: {
    fontSize: '13px',
    color: '#888888',
    lineHeight: 1.6,
    margin: '0 0 24px',
  },
  dropZone: {
    border: '2px dashed rgba(255, 255, 255, 0.15)',
    borderRadius: '10px',
    padding: '40px 20px',
    cursor: 'pointer',
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
    transition: 'border-color 0.15s ease, background-color 0.15s ease',
  },
  dropZoneLoading: {
    borderColor: '#a80303',
    backgroundColor: 'rgba(168, 3, 3, 0.05)',
  },
  uploadIconWrapper: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '56px',
    height: '56px',
    borderRadius: '50%',
    backgroundColor: 'rgba(168, 3, 3, 0.1)',
    marginBottom: '12px',
  },
  dropText: {
    fontSize: '14px',
    fontWeight: 600,
    color: '#ffffff',
    margin: '0 0 4px',
  },
  dropSub: {
    fontSize: '12px',
    color: '#888888',
    margin: 0,
  },
  spinWrap: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '12px',
  },
  spinner: {
    width: '32px',
    height: '32px',
    border: '3px solid rgba(255, 255, 255, 0.1)',
    borderTopColor: '#a80303',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  spinText: {
    fontSize: '13px',
    color: '#a3a3a3',
  },

  formGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: '16px',
    marginTop: '16px',
  },
  fieldGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  fieldLabel: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#a3a3a3',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  input: {
    backgroundColor: '#1a1a1a',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '8px',
    color: '#ffffff',
    padding: '10px 12px',
    fontSize: '14px',
    outline: 'none',
  },
  select: {
    backgroundColor: '#1a1a1a',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '8px',
    color: '#ffffff',
    padding: '10px 12px',
    fontSize: '14px',
    outline: 'none',
    cursor: 'pointer',
  },

  // ── Roles / Switches Section ──
  rolesSection: {
    marginTop: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  rolesSectionTitle: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#a3a3a3',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  rolesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '12px',
  },
  toggleCard: {
    backgroundColor: '#181818',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: '10px',
    padding: '12px 14px',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  toggleCardActive: {
    borderColor: '#a80303',
    backgroundColor: 'rgba(168, 3, 3, 0.08)',
  },
  toggleCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '4px',
  },
  toggleCardTitle: {
    fontSize: '13px',
    fontWeight: 700,
    color: '#ffffff',
  },
  toggleCardDesc: {
    fontSize: '11px',
    color: '#888888',
    margin: 0,
  },
  switchTrack: {
    width: '38px',
    height: '20px',
    borderRadius: '10px',
    position: 'relative',
    transition: 'background-color 0.15s ease',
  },
  switchThumb: {
    width: '16px',
    height: '16px',
    borderRadius: '50%',
    backgroundColor: '#ffffff',
    position: 'absolute',
    top: '2px',
    transition: 'transform 0.15s ease',
    boxShadow: '0 1px 3px rgba(0,0,0,0.4)',
  },

  gridHintText: {
    fontSize: '12px',
    color: '#888888',
    marginBottom: '12px',
  },
  saveBar: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: '12px',
    marginTop: '24px',
    flexWrap: 'wrap',
  },
  slotCountText: {
    fontSize: '13px',
    color: '#a3a3a3',
  },
  btnPrimary: {
    backgroundColor: '#a80303',
    color: '#ffffff',
    border: 'none',
    borderRadius: '8px',
    padding: '10px 24px',
    fontSize: '13px',
    fontWeight: 700,
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
  },
  btnSecondary: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '8px',
    color: '#e5e5e5',
    padding: '8px 14px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },

  // ── Header Individual ──
  memberNameHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },

  // ── Estados vazios / loading ──
  loadingBox: {
    textAlign: 'center',
    padding: '48px 0',
    color: '#888888',
    fontSize: '14px',
  },
  emptyCard: {
    textAlign: 'center',
    padding: '48px 24px',
    backgroundColor: '#141414',
    border: '1px solid rgba(255, 255, 255, 0.06)',
    borderRadius: '12px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '8px',
  },
  emptyTitle: {
    fontSize: '15px',
    fontWeight: 600,
    color: '#ffffff',
    margin: 0,
  },
  emptySubtitle: {
    fontSize: '13px',
    color: '#888888',
    margin: 0,
    maxWidth: '420px',
  },
};
