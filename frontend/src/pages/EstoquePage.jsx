import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import { useAuth } from '../context/AuthContext';
import {
  getStockItems,
  createStockItem,
  updateStockItem,
  deleteStockItem,
  adjustStockQty,
  sendStockAlert,
  getStockCategories,
  createStockCategory,
  deleteStockCategory,
} from '../services/api';
import toast from 'react-hot-toast';

const UNIDADES = ['un', 'g', 'kg', 'm', 'cm', 'rolo', 'caixa', 'folha', 'par'];

const STATUS_META = {
  normal:   { label: 'Normal',   bg: 'rgba(34,197,94,0.12)',  color: '#4ade80', border: 'rgba(34,197,94,0.25)', dot: '#22c55e' },
  baixo:    { label: 'Baixo',    bg: 'rgba(234,179,8,0.12)',  color: '#facc15', border: 'rgba(234,179,8,0.25)', dot: '#eab308' },
  esgotado: { label: 'Esgotado', bg: 'rgba(239,68,68,0.12)',  color: '#f87171', border: 'rgba(239,68,68,0.25)', dot: '#ef4444' },
};

function calcStatus(item) {
  if (item.quantidade === 0) return 'esgotado';
  if (item.quantidade <= item.estoqueMinimo) return 'baixo';
  return 'normal';
}

function makeEmpty(cats) {
  return {
    nome: '', categoria: cats[0]?.nome || '', quantidade: '', unidade: 'un',
    estoqueMinimo: '5', descricao: '',
  };
}

// ─── Ícones SVG Limpos ────────────────────────────────────────────────────────
const Icons = {
  Package: ({ size = 18, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16.5 9.4 7.55 4.24a1.78 1.78 0 0 0-2.5 1.55v12.42a1.78 1.78 0 0 0 2.5 1.55L16.5 14.6" />
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  ),
  AlertTriangle: ({ size = 18, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  ),
  CheckCircle: ({ size = 18, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  ),
  XCircle: ({ size = 18, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
  ),
  Tag: ({ size = 15, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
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
  Search: ({ size = 15, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  ),
  Plus: ({ size = 15, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  ),
  ShoppingCart: ({ size = 15, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="21" r="1" />
      <circle cx="20" cy="21" r="1" />
      <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
    </svg>
  ),
  Mail: ({ size = 15, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  ),
};

// ─── Componentes auxiliares ───────────────────────────────────────────────────

function StatusBadge({ item }) {
  const st = calcStatus(item);
  const m  = STATUS_META[st];
  return (
    <span style={{ ...s.badge, background: m.bg, color: m.color, border: `1px solid ${m.border}` }}>
      <span style={{ ...s.badgeDot, background: m.dot }} />
      {m.label}
    </span>
  );
}

function SummaryCard({ label, value, color, icon, sub }) {
  return (
    <div style={{ ...s.card, borderTop: `3px solid ${color}` }}>
      <div style={s.cardTopRow}>
        <div style={{ fontSize: 26, fontWeight: 800, color }}>{value}</div>
        {icon && <div style={{ color, opacity: 0.85 }}>{icon}</div>}
      </div>
      <div style={s.cardLabel}>{label}</div>
      {sub !== undefined && <div style={s.cardSub}>{sub}</div>}
    </div>
  );
}

// ─── Modal Lista de Compras ───────────────────────────────────────────────────

function ShoppingListModal({ onClose }) {
  const [criticos, setCriticos] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [copied, setCopied]     = useState(false);

  useEffect(() => {
    getStockItems()
      .then(all => setCriticos(all.filter(i => calcStatus(i) !== 'normal')))
      .catch(() => toast.error('Erro ao carregar itens.'))
      .finally(() => setLoading(false));
  }, []);

  const esgotados = criticos.filter(i => calcStatus(i) === 'esgotado');
  const baixos    = criticos.filter(i => calcStatus(i) === 'baixo');

  const buildText = () => {
    const data = new Date().toLocaleDateString('pt-BR');
    const lines = [`Lista de Compras — Microraptor`, `Data: ${data}`, ''];

    if (esgotados.length) {
      lines.push(`ESGOTADOS (${esgotados.length})`);
      esgotados.forEach(i => lines.push(`  • ${i.nome} — ${i.categoria} (0 ${i.unidade}, min. ${i.estoqueMinimo})`));
      lines.push('');
    }
    if (baixos.length) {
      lines.push(`ESTOQUE BAIXO (${baixos.length})`);
      baixos.forEach(i => lines.push(`  • ${i.nome} — ${i.categoria} (${i.quantidade} ${i.unidade}, min. ${i.estoqueMinimo})`));
    }
    return lines.join('\n');
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(buildText()).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleDownloadPDF = () => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const data = new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' });
    const pageW = doc.internal.pageSize.getWidth();
    let y = 18;

    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Lista de Compras — Microraptor', 14, y);
    y += 7;

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120, 120, 120);
    doc.text(`Gerada em ${data}`, 14, y);
    doc.setTextColor(0, 0, 0);
    y += 10;

    const drawTable = (titulo, itens, corFundo, corTexto) => {
      if (!itens.length) return;

      doc.setFillColor(...corFundo);
      doc.roundedRect(14, y, pageW - 28, 8, 2, 2, 'F');
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...corTexto);
      doc.text(`${titulo} — ${itens.length} item(s)`, 18, y + 5.5);
      doc.setTextColor(0, 0, 0);
      y += 12;

      doc.setFillColor(245, 245, 245);
      doc.rect(14, y, pageW - 28, 7, 'F');
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(100, 100, 100);
      doc.text('MATERIAL',   16, y + 5);
      doc.text('CATEGORIA',  80, y + 5);
      doc.text('QTD ATUAL', 130, y + 5);
      doc.text('MINIMO',    165, y + 5);
      doc.setTextColor(0, 0, 0);
      y += 7;

      itens.forEach((item, idx) => {
        if (y > 270) { doc.addPage(); y = 18; }
        if (idx % 2 === 0) {
          doc.setFillColor(252, 252, 252);
          doc.rect(14, y, pageW - 28, 7, 'F');
        }
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.text(item.nome.substring(0, 35),     16, y + 5);
        doc.text(item.categoria.substring(0, 20), 80, y + 5);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...corTexto);
        doc.text(`${item.quantidade} ${item.unidade}`, 130, y + 5);
        doc.setTextColor(0, 0, 0);
        doc.setFont('helvetica', 'normal');
        doc.text(`${item.estoqueMinimo} ${item.unidade}`, 165, y + 5);

        doc.setDrawColor(230, 230, 230);
        doc.line(14, y + 7, pageW - 14, y + 7);
        y += 7;
      });

      y += 6;
    };

    drawTable('ESGOTADOS',    esgotados, [254, 226, 226], [185, 28,  28]);
    drawTable('ESTOQUE BAIXO', baixos,   [254, 249, 195], [146, 64,  14]);

    doc.save('lista-de-compras.pdf');
  };

  return (
    <div style={s.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ ...s.modal, maxWidth: 540 }}>
        <div style={s.modalHeader}>
          <div>
            <h3 style={s.modalTitle}>Lista de Compras</h3>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' })}
            </span>
          </div>
          <button style={s.closeBtn} onClick={onClose}>✕</button>
        </div>

        <div style={{ padding: '18px 24px 24px', maxHeight: '72vh', overflowY: 'auto' }}>
          {loading ? (
            <div style={{ ...s.center, padding: '40px 0' }}>
              <div style={s.spinner} />
            </div>
          ) : criticos.length === 0 ? (
            <div style={s.emptyList}>
              <Icons.CheckCircle size={40} color="#22c55e" />
              <div style={{ fontWeight: 700, marginTop: 12, marginBottom: 4, color: 'var(--text)' }}>Estoque em dia!</div>
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                Nenhum material esgotado ou abaixo do mínimo.
              </div>
            </div>
          ) : (
            <>
              {esgotados.length > 0 && (
                <div style={s.listSection}>
                  <div style={{ ...s.listSectionTitle, ...s.titleRed }}>
                    🚨 Esgotados — {esgotados.length} item(s)
                  </div>
                  {esgotados.map(item => (
                    <div key={item._id} style={s.listRow}>
                      <div style={s.listRowLeft}>
                        <span style={s.listName}>{item.nome}</span>
                        <span style={s.listCat}>{item.categoria}</span>
                      </div>
                      <div style={s.listRowRight}>
                        <span style={s.listQtyRed}>0 {item.unidade}</span>
                        <span style={s.listMin}>mín. {item.estoqueMinimo}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {baixos.length > 0 && (
                <div style={s.listSection}>
                  <div style={{ ...s.listSectionTitle, ...s.titleYellow }}>
                    ⚠️ Estoque baixo — {baixos.length} item(s)
                  </div>
                  {baixos.map(item => (
                    <div key={item._id} style={s.listRow}>
                      <div style={s.listRowLeft}>
                        <span style={s.listName}>{item.nome}</span>
                        <span style={s.listCat}>{item.categoria}</span>
                      </div>
                      <div style={s.listRowRight}>
                        <span style={s.listQtyYellow}>{item.quantidade} {item.unidade}</span>
                        <span style={s.listMin}>mín. {item.estoqueMinimo}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {!loading && criticos.length > 0 && (
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 24, flexWrap: 'wrap' }}>
              <button style={s.btnOutline} onClick={handleDownloadPDF}>Baixar PDF</button>
              <button style={s.btnPrimary} onClick={handleCopy}>
                {copied ? '✓ Copiado!' : 'Copiar lista'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Modal Gerenciar Categorias (Modernizado & Responsivo) ───────────────────

function CatManagerModal({ categories, onClose, onChanged }) {
  const [nova, setNova]         = useState('');
  const [catSearch, setCatSearch] = useState('');
  const [saving, setSaving]     = useState(false);
  const [deleting, setDel]      = useState(null);

  const filteredCats = useMemo(() => {
    if (!catSearch.trim()) return categories;
    return categories.filter(c => c.nome.toLowerCase().includes(catSearch.toLowerCase()));
  }, [categories, catSearch]);

  const handleCreate = async () => {
    if (!nova.trim()) {
      return toast.error('Digite o nome da categoria antes de adicionar.');
    }
    setSaving(true);
    try {
      await createStockCategory(nova.trim());
      toast.success('Categoria criada!');
      setNova('');
      onChanged();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao criar categoria.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat) => {
    if (cat.itemCount > 0) {
      return toast.error(`Essa categoria tem ${cat.itemCount} item(s). Reatribua-os antes de excluir.`);
    }
    if (!window.confirm(`Remover a categoria "${cat.nome}"?`)) return;
    setDel(cat._id);
    try {
      await deleteStockCategory(cat._id);
      toast.success('Categoria removida.');
      onChanged();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao remover categoria.');
    } finally {
      setDel(null);
    }
  };

  return (
    <div style={s.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ ...s.modal, maxWidth: 520 }}>
        <div style={s.modalHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={s.headerIconWrap}>
              <Icons.Tag size={18} color="#a80303" />
            </div>
            <div>
              <h3 style={s.modalTitle}>Gerenciar Categorias</h3>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
                {categories.length} categoria(s) cadastrada(s)
              </p>
            </div>
          </div>
          <button style={s.closeBtn} onClick={onClose}>✕</button>
        </div>

        <div style={{ padding: '20px 24px' }}>
          {/* Criar nova */}
          <div style={s.label}>Nova Categoria</div>
          <div style={{ display: 'flex', gap: 8, marginTop: 6, marginBottom: 20 }}>
            <input
              style={{ ...s.input, flex: 1 }}
              placeholder="Ex: Solda, Tinta, Eletrodos..."
              value={nova}
              onChange={e => setNova(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreate()}
            />
            <button
              style={{
                ...s.btnPrimary,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '9px 18px',
                opacity: saving ? 0.6 : 1,
              }}
              onClick={handleCreate}
              disabled={saving}
            >
              <Icons.Plus size={14} />
              {saving ? 'Criando...' : 'Adicionar'}
            </button>
          </div>

          {/* Busca rápida de categorias */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div style={s.label}>Categorias Existentes</div>
            {categories.length > 5 && (
              <input
                style={{ ...s.input, padding: '4px 10px', fontSize: 12, maxWidth: 160 }}
                placeholder="Filtrar..."
                value={catSearch}
                onChange={e => setCatSearch(e.target.value)}
              />
            )}
          </div>

          {/* Lista com scroll suave */}
          <div style={s.catListContainer}>
            {filteredCats.map(cat => {
              const hasItems = cat.itemCount > 0;
              return (
                <div key={cat._id} style={s.catRowModern}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                    <span style={s.catDot} />
                    <span style={s.catRowName}>{cat.nome}</span>
                    <span
                      style={{
                        ...s.catCountBadge,
                        backgroundColor: hasItems ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)',
                        color: hasItems ? '#f5f5f5' : '#888',
                      }}
                    >
                      {cat.itemCount} {cat.itemCount === 1 ? 'item' : 'itens'}
                    </span>
                  </div>

                  <button
                    style={{
                      ...s.catDeleteBtn,
                      opacity: deleting === cat._id ? 0.4 : hasItems ? 0.35 : 1,
                      cursor: hasItems ? 'not-allowed' : 'pointer',
                    }}
                    disabled={deleting === cat._id || hasItems}
                    onClick={() => handleDelete(cat)}
                    title={hasItems ? 'Não é possível excluir categorias com itens vinculados' : 'Excluir categoria'}
                  >
                    <Icons.Trash size={12} color={hasItems ? '#888' : '#ef4444'} />
                    {hasItems ? 'Vinculada' : 'Remover'}
                  </button>
                </div>
              );
            })}

            {filteredCats.length === 0 && (
              <div style={{ color: 'var(--text-muted)', fontSize: 13, textAlign: 'center', padding: '24px 0' }}>
                {catSearch ? 'Nenhuma categoria corresponde à busca.' : 'Nenhuma categoria cadastrada.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Modal Formulário de Item ─────────────────────────────────────────────────

function ItemModal({ item, categories, onClose, onSaved }) {
  const [form, setForm] = useState(item ? {
    nome: item.nome,
    categoria: item.categoria,
    quantidade: String(item.quantidade),
    unidade: item.unidade,
    estoqueMinimo: String(item.estoqueMinimo),
    descricao: item.descricao || '',
  } : makeEmpty(categories));
  const [saving, setSaving] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nome.trim()) return toast.error('Nome é obrigatório.');
    if (!form.categoria) return toast.error('Selecione uma categoria.');
    if (form.quantidade === '' || isNaN(Number(form.quantidade))) return toast.error('Quantidade inválida.');

    setSaving(true);
    try {
      const payload = {
        nome: form.nome.trim(),
        categoria: form.categoria,
        quantidade: Number(form.quantidade),
        unidade: form.unidade,
        estoqueMinimo: Number(form.estoqueMinimo) || 0,
        descricao: form.descricao.trim(),
      };
      if (item) {
        await updateStockItem(item._id, payload);
        toast.success('Item atualizado com sucesso!');
      } else {
        await createStockItem(payload);
        toast.success('Item adicionado ao estoque!');
      }
      onSaved();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Erro ao salvar item.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={s.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
      <div style={{ ...s.modal, maxWidth: 560 }}>
        <div style={s.modalHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={s.headerIconWrap}>
              <Icons.Package size={18} color="#a80303" />
            </div>
            <h3 style={s.modalTitle}>{item ? 'Editar Item do Estoque' : 'Adicionar Novo Item'}</h3>
          </div>
          <button style={s.closeBtn} onClick={onClose}>✕</button>
        </div>

        <form onSubmit={handleSubmit} style={s.modalBody}>
          <div style={s.grid2}>
            <div style={s.field}>
              <label style={s.label}>Nome do Material *</label>
              <input
                style={s.input}
                value={form.nome}
                onChange={e => set('nome', e.target.value)}
                placeholder="Ex: Cola Epóxi Araldite, Fibra de Vidro..."
              />
            </div>
            <div style={s.field}>
              <label style={s.label}>Categoria *</label>
              <select style={s.select} value={form.categoria} onChange={e => set('categoria', e.target.value)}>
                {categories.map(c => <option key={c._id} value={c.nome}>{c.nome}</option>)}
              </select>
            </div>
            <div style={s.field}>
              <label style={s.label}>Quantidade Inicial *</label>
              <input
                style={s.input}
                type="number"
                min="0"
                value={form.quantidade}
                onChange={e => set('quantidade', e.target.value)}
                placeholder="0"
              />
            </div>
            <div style={s.field}>
              <label style={s.label}>Unidade de Medida</label>
              <select style={s.select} value={form.unidade} onChange={e => set('unidade', e.target.value)}>
                {UNIDADES.map(u => <option key={u}>{u}</option>)}
              </select>
            </div>
            <div style={s.field}>
              <label style={s.label}>Estoque Mínimo</label>
              <input
                style={s.input}
                type="number"
                min="0"
                value={form.estoqueMinimo}
                onChange={e => set('estoqueMinimo', e.target.value)}
                placeholder="5"
              />
              <span style={s.hint}>Abaixo desse valor é sinalizado como crítico</span>
            </div>
            <div style={s.field}>
              <label style={s.label}>Descrição / Localização</label>
              <input
                style={s.input}
                value={form.descricao}
                onChange={e => set('descricao', e.target.value)}
                placeholder="Ex: Gaveta 3, Armário da oficina"
              />
            </div>
          </div>

          <div style={s.modalFooter}>
            <button type="button" style={s.btnOutline} onClick={onClose}>Cancelar</button>
            <button type="submit" style={s.btnPrimary} disabled={saving}>
              {saving ? 'Salvando...' : item ? 'Salvar Alterações' : 'Adicionar Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Página Principal ────────────────────────────────────────────────────────

export default function EstoquePage() {
  const { isAdmin } = useAuth();
  const [items, setItems]                       = useState([]);
  const [categories, setCategories]             = useState([]);
  const [loading, setLoading]                   = useState(true);
  const [filterCat, setFilterCat]               = useState('Todos');
  const [search, setSearch]                     = useState('');
  const [editItem, setEditItem]                 = useState(null);
  const [showForm, setShowForm]                 = useState(false);
  const [showCatMgr, setShowCatMgr]             = useState(false);
  const [alerting, setAlerting]                 = useState(false);
  const [adjusting, setAdjusting]               = useState({});
  const [showShoppingList, setShowShoppingList] = useState(false);

  const loadCats = useCallback(async () => {
    try { setCategories(await getStockCategories()); } catch { /* silencioso */ }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (filterCat !== 'Todos') params.categoria = filterCat;
      if (search.trim()) params.search = search.trim();
      setItems(await getStockItems(params));
    } catch {
      toast.error('Erro ao carregar estoque.');
    } finally {
      setLoading(false);
    }
  }, [filterCat, search]);

  useEffect(() => { loadCats(); }, [loadCats]);
  useEffect(() => { load(); }, [load]);

  // Summary
  const total    = items.length;
  const esgotado = items.filter(i => calcStatus(i) === 'esgotado').length;
  const baixo    = items.filter(i => calcStatus(i) === 'baixo').length;
  const normal   = total - esgotado - baixo;

  // Actions
  const openCreate       = () => { setEditItem(null); setShowForm(true); };
  const openEdit         = (item) => { setEditItem(item); setShowForm(true); };
  const closeForm        = () => { setShowForm(false); setEditItem(null); };
  const handleSaved      = () => { closeForm(); load(); };
  const handleCatChanged = () => { loadCats(); load(); };

  const handleDelete = async (item) => {
    if (!window.confirm(`Remover "${item.nome}" do estoque?`)) return;
    try {
      await deleteStockItem(item._id);
      toast.success('Item removido com sucesso.');
      load();
    } catch {
      toast.error('Erro ao remover item.');
    }
  };

  const handleAdjust = async (item, delta) => {
    setAdjusting(a => ({ ...a, [item._id]: true }));
    try {
      const updated = await adjustStockQty(item._id, delta);
      setItems(prev => prev.map(i => i._id === updated._id ? updated : i));
      if (delta < 0 && calcStatus(updated) !== 'normal') {
        toast(`${updated.nome} com estoque ${calcStatus(updated)}`);
      }
    } catch {
      toast.error('Erro ao ajustar quantidade.');
    } finally {
      setAdjusting(a => ({ ...a, [item._id]: false }));
    }
  };

  const handleAlertAll = async () => {
    setAlerting(true);
    try {
      const { message, sent } = await sendStockAlert();
      if (sent > 0) toast.success(`Alerta enviado para ${sent} item(s)!`);
      else toast('Nenhum item em estado crítico.');
    } catch {
      toast.error('Erro ao enviar alerta por e-mail.');
    } finally {
      setAlerting(false);
    }
  };

  return (
    <div style={s.page}>
      {/* ── Header ── */}
      <div style={s.header}>
        <div>
          <h1 style={s.title}>Estoque da Sala & Oficina</h1>
          <p style={s.subtitle}>
            Controle de insumos, matérias-primas e materiais de consumo da Microraptor
          </p>
        </div>
        <div style={s.headerActions}>
          <button style={s.btnOutline} onClick={() => setShowShoppingList(true)}>
            <Icons.ShoppingCart size={14} />
            Lista de Compras
          </button>
          <button style={s.btnAlert} onClick={handleAlertAll} disabled={alerting}>
            <Icons.Mail size={14} color="#4ade80" />
            {alerting ? 'Enviando...' : 'Alertar E-mail'}
          </button>
          <button style={s.btnOutline} onClick={() => setShowCatMgr(true)}>
            <Icons.Tag size={14} />
            Categorias
          </button>
          <button style={s.btnPrimary} onClick={openCreate}>
            <Icons.Plus size={14} />
            Adicionar Item
          </button>
        </div>
      </div>

      {/* ── Cards de Resumo ── */}
      <div style={s.summaryRow}>
        <SummaryCard
          label="Total de Materiais"
          value={total}
          color="#38bdf8"
          icon={<Icons.Package size={22} />}
        />
        <SummaryCard
          label="Estoque Normal"
          value={normal}
          color="#4ade80"
          icon={<Icons.CheckCircle size={22} />}
        />
        <SummaryCard
          label="Estoque Baixo"
          value={baixo}
          color="#facc15"
          sub="Abaixo do limite mínimo"
          icon={<Icons.AlertTriangle size={22} />}
        />
        <SummaryCard
          label="Esgotados"
          value={esgotado}
          color="#f87171"
          sub="Necessita reposição"
          icon={<Icons.XCircle size={22} />}
        />
      </div>

      {/* ── Barra de Filtros e Busca ── */}
      <div style={s.filterBar}>
        <div style={s.searchWrap}>
          <Icons.Search size={15} color="#888" />
          <input
            style={s.searchInput}
            placeholder="Buscar material por nome..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          {search && (
            <button style={s.clearBtn} onClick={() => setSearch('')}>✕</button>
          )}
        </div>

        <div style={s.catTabs}>
          {['Todos', ...categories.map(c => c.nome)].map(cat => {
            const isActive = filterCat === cat;
            return (
              <button
                key={cat}
                style={{ ...s.catTab, ...(isActive ? s.catTabActive : {}) }}
                onClick={() => setFilterCat(cat)}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Tabela e Cards ── */}
      {loading ? (
        <div style={s.center}>
          <div style={s.spinner} />
          <span style={{ color: 'var(--text-muted)', marginTop: 14 }}>Carregando estoque...</span>
        </div>
      ) : items.length === 0 ? (
        <div style={s.empty}>
          <Icons.Package size={36} color="#666" />
          <p style={{ marginTop: 12, fontWeight: 600, color: 'var(--text)' }}>
            {search || filterCat !== 'Todos'
              ? 'Nenhum material encontrado com esses filtros.'
              : 'Nenhum item cadastrado no estoque.'}
          </p>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Clique em "+ Adicionar Item" para registrar o primeiro material.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="payment-table-desktop">
            <div style={s.tableContainer}>
              <table style={s.table}>
                <thead>
                  <tr>
                    <th style={s.th}>Material</th>
                    <th style={s.th}>Categoria</th>
                    <th style={{ ...s.th, textAlign: 'center' }}>Quantidade</th>
                    <th style={s.th}>Mínimo</th>
                    <th style={s.th}>Status</th>
                    {isAdmin && <th style={{ ...s.th, textAlign: 'right' }}>Ações</th>}
                  </tr>
                </thead>
                <tbody>
                  {items.map(item => (
                    <tr key={item._id} style={s.tr}>
                      <td style={s.td}>
                        <div style={s.itemName}>{item.nome}</div>
                        {item.descricao && <div style={s.itemDesc}>{item.descricao}</div>}
                      </td>
                      <td style={s.td}>
                        <span style={s.catPill}>{item.categoria}</span>
                      </td>
                      <td style={s.td}>
                        <div style={s.qtyRow}>
                          <button
                            style={s.qtyBtn}
                            disabled={!!adjusting[item._id]}
                            onClick={() => handleAdjust(item, -1)}
                            title="Diminuir quantidade"
                          >
                            −
                          </button>
                          <span style={s.qtyVal}>
                            {item.quantidade} <span style={s.unit}>{item.unidade}</span>
                          </span>
                          <button
                            style={s.qtyBtn}
                            disabled={!!adjusting[item._id]}
                            onClick={() => handleAdjust(item, +1)}
                            title="Aumentar quantidade"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td style={s.td}>
                        <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                          {item.estoqueMinimo} {item.unidade}
                        </span>
                      </td>
                      <td style={s.td}><StatusBadge item={item} /></td>
                      {isAdmin && (
                        <td style={{ ...s.td, textAlign: 'right' }}>
                          <div style={{ ...s.actions, justifyContent: 'flex-end' }}>
                            <button style={s.editBtn} onClick={() => openEdit(item)}>
                              <Icons.Edit size={12} />
                              Editar
                            </button>
                            <button style={s.delBtn} onClick={() => handleDelete(item)}>
                              <Icons.Trash size={12} />
                              Remover
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="payment-cards-mobile">
            {items.map(item => (
              <div key={item._id} style={s.mobileCard}>
                <div style={s.mobileCardHeader}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={s.itemName}>{item.nome}</div>
                    <span style={s.catPill}>{item.categoria}</span>
                  </div>
                  <StatusBadge item={item} />
                </div>

                <div style={s.mobileQtyRow}>
                  <button
                    style={s.qtyBtnLg}
                    disabled={!!adjusting[item._id]}
                    onClick={() => handleAdjust(item, -1)}
                  >
                    −
                  </button>
                  <div style={{ textAlign: 'center' }}>
                    <div style={s.qtyValLg}>{item.quantidade}</div>
                    <div style={s.unit}>{item.unidade}</div>
                  </div>
                  <button
                    style={s.qtyBtnLg}
                    disabled={!!adjusting[item._id]}
                    onClick={() => handleAdjust(item, +1)}
                  >
                    +
                  </button>
                </div>

                <div style={s.mobileInfo}>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                    Estoque mínimo: <strong>{item.estoqueMinimo} {item.unidade}</strong>
                  </span>
                  {item.descricao && <span style={s.itemDesc}>{item.descricao}</span>}
                </div>

                {isAdmin && (
                  <div style={s.actionsMobile}>
                    <button style={s.editBtn} onClick={() => openEdit(item)}>
                      <Icons.Edit size={12} />
                      Editar
                    </button>
                    <button style={s.delBtn} onClick={() => handleDelete(item)}>
                      <Icons.Trash size={12} />
                      Remover
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}

      {/* ── Modais ── */}
      {showForm && (
        <ItemModal item={editItem} categories={categories} onClose={closeForm} onSaved={handleSaved} />
      )}
      {showCatMgr && (
        <CatManagerModal categories={categories} onClose={() => setShowCatMgr(false)} onChanged={handleCatChanged} />
      )}
      {showShoppingList && (
        <ShoppingListModal onClose={() => setShowShoppingList(false)} />
      )}
    </div>
  );
}

// ─── Estilos Modernos & Fluidos (Dark Theme) ──────────────────────────────────

const s = {
  page: { paddingBottom: 40, minWidth: 0 },

  header: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 16,
    marginBottom: 24,
  },
  title: {
    fontSize: 22,
    fontWeight: 800,
    color: 'var(--text)',
    letterSpacing: '-0.02em',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: 'var(--text-muted)',
  },
  headerActions: {
    display: 'flex',
    gap: 8,
    flexWrap: 'wrap',
    alignItems: 'center',
  },

  // ── Cards de Resumo ──
  summaryRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
    gap: 12,
    marginBottom: 24,
  },
  card: {
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    padding: '16px 18px',
    boxShadow: '0 2px 10px rgba(0,0,0,0.2)',
    transition: 'transform 0.12s ease',
  },
  cardTopRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardLabel: {
    fontSize: 12,
    color: 'var(--text-muted)',
    marginTop: 6,
    fontWeight: 600,
  },
  cardSub: {
    fontSize: 11,
    color: 'var(--text-muted)',
    marginTop: 2,
    opacity: 0.8,
  },

  // ── Filtros e Busca ──
  filterBar: {
    display: 'flex',
    gap: 12,
    marginBottom: 20,
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  searchWrap: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: '0 12px',
    flex: '1 1 260px',
    maxWidth: 380,
  },
  searchInput: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text)',
    padding: '9px 0',
    fontSize: 13,
    width: '100%',
    outline: 'none',
  },
  clearBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    fontSize: 12,
  },
  catTabs: {
    display: 'flex',
    gap: 6,
    flexWrap: 'wrap',
    overflowX: 'auto',
    maxWidth: '100%',
    paddingBottom: 2,
  },
  catTab: {
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    color: 'var(--text-muted)',
    borderRadius: 20,
    padding: '6px 14px',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    whiteSpace: 'nowrap',
  },
  catTabActive: {
    background: 'var(--primary)',
    color: '#fff',
    border: '1px solid var(--primary)',
    boxShadow: '0 2px 8px rgba(168,3,3,0.3)',
  },

  // ── Tabela ──
  tableContainer: {
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    overflow: 'hidden',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
  },
  th: {
    textAlign: 'left',
    fontSize: 11,
    fontWeight: 700,
    color: 'var(--text-muted)',
    padding: '12px 14px',
    borderBottom: '1px solid var(--border)',
    background: 'rgba(255,255,255,0.02)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  tr: {
    borderBottom: '1px solid var(--border)',
    transition: 'background 0.1s ease',
  },
  td: {
    padding: '12px 14px',
    fontSize: 13,
    verticalAlign: 'middle',
  },
  itemName: {
    fontWeight: 600,
    color: 'var(--text)',
  },
  itemDesc: {
    fontSize: 11,
    color: 'var(--text-muted)',
    marginTop: 2,
  },
  catPill: {
    display: 'inline-block',
    fontSize: 11,
    fontWeight: 600,
    padding: '2px 8px',
    borderRadius: 4,
    background: 'rgba(168,3,3,0.12)',
    color: '#ef4444',
    border: '1px solid rgba(168,3,3,0.25)',
  },

  // ── Quantidade ──
  qtyRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  qtyBtn: {
    width: 26,
    height: 26,
    borderRadius: 6,
    background: 'rgba(255,255,255,0.06)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    fontSize: 16,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    lineHeight: 1,
    transition: 'background 0.12s ease',
  },
  qtyVal: {
    fontWeight: 700,
    fontSize: 14,
    minWidth: 40,
    textAlign: 'center',
  },
  unit: {
    fontSize: 11,
    color: 'var(--text-muted)',
  },

  // ── Badges ──
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: '3px 8px',
    borderRadius: 16,
    fontSize: 11,
    fontWeight: 600,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
  },

  // ── Ações ──
  actions: {
    display: 'flex',
    gap: 6,
    alignItems: 'center',
  },
  actionsMobile: {
    display: 'flex',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTop: '1px solid var(--border)',
    justifyContent: 'flex-end',
  },
  editBtn: {
    background: 'transparent',
    color: '#38bdf8',
    border: '1px solid rgba(56, 189, 248, 0.3)',
    padding: '4px 10px',
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 500,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  delBtn: {
    background: 'rgba(239, 68, 68, 0.08)',
    color: '#ef4444',
    border: '1px solid rgba(239, 68, 68, 0.25)',
    padding: '4px 10px',
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 500,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },

  // ── Mobile Cards ──
  mobileCard: {
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    padding: '14px 16px',
    marginBottom: 10,
    boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
  },
  mobileCardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 8,
  },
  mobileQtyRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    padding: '10px 0',
    background: 'rgba(255,255,255,0.02)',
    borderRadius: 8,
    marginBottom: 10,
  },
  qtyBtnLg: {
    width: 36,
    height: 36,
    borderRadius: 8,
    background: 'rgba(255,255,255,0.08)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    fontSize: 20,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyValLg: {
    fontSize: 24,
    fontWeight: 800,
    color: 'var(--text)',
    lineHeight: 1,
  },
  mobileInfo: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 12,
  },

  // ── Botões Globais ──
  btnPrimary: {
    background: 'var(--primary)',
    color: '#fff',
    padding: '8px 14px',
    borderRadius: 'var(--radius)',
    fontSize: 13,
    fontWeight: 600,
    boxShadow: '0 2px 8px rgba(168,3,3,0.3)',
    cursor: 'pointer',
    border: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  btnAlert: {
    background: 'rgba(34, 197, 94, 0.1)',
    color: '#4ade80',
    border: '1px solid rgba(34, 197, 94, 0.3)',
    padding: '8px 14px',
    borderRadius: 'var(--radius)',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  btnOutline: {
    background: 'transparent',
    color: 'var(--text)',
    border: '1px solid var(--border)',
    padding: '8px 14px',
    borderRadius: 'var(--radius)',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },

  // ── Modais ──
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.8)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: 14,
  },
  modal: {
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
    width: '100%',
    maxWidth: 540,
    maxHeight: '92vh',
    overflowY: 'auto',
    boxShadow: '0 16px 40px rgba(0,0,0,0.6)',
  },
  modalHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 20px',
    borderBottom: '1px solid var(--border)',
  },
  headerIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    background: 'rgba(168,3,3,0.15)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: 700,
    color: 'var(--text)',
    margin: 0,
  },
  closeBtn: {
    background: 'transparent',
    color: 'var(--text-muted)',
    fontSize: 18,
    border: 'none',
    cursor: 'pointer',
    padding: '2px 6px',
  },
  modalBody: {
    padding: '20px',
  },
  modalFooter: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 20,
    flexWrap: 'wrap',
  },

  // ── Formulários ──
  grid2: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: '12px 16px',
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: 700,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
  },
  input: {
    background: 'var(--bg)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    borderRadius: 6,
    padding: '8px 12px',
    fontSize: 13,
    outline: 'none',
    boxSizing: 'border-box',
    width: '100%',
  },
  select: {
    background: 'var(--bg)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    borderRadius: 6,
    padding: '8px 12px',
    fontSize: 13,
    outline: 'none',
    cursor: 'pointer',
    boxSizing: 'border-box',
    width: '100%',
  },
  hint: {
    fontSize: 11,
    color: 'var(--text-muted)',
    marginTop: 2,
  },

  // ── Gerenciador de Categorias ──
  catListContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    maxHeight: '320px',
    overflowY: 'auto',
    paddingRight: 4,
  },
  catRowModern: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 12px',
    background: 'rgba(255,255,255,0.02)',
    borderRadius: 6,
    border: '1px solid var(--border)',
    gap: 8,
  },
  catDot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
    background: 'var(--primary)',
    flexShrink: 0,
  },
  catRowName: {
    fontWeight: 600,
    fontSize: 13,
    color: 'var(--text)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  catCountBadge: {
    fontSize: 11,
    fontWeight: 500,
    padding: '2px 6px',
    borderRadius: 4,
    flexShrink: 0,
  },
  catDeleteBtn: {
    background: 'transparent',
    border: '1px solid var(--border)',
    color: '#ef4444',
    padding: '4px 8px',
    borderRadius: 4,
    fontSize: 11,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },

  // ── Lista de Compras Modal ──
  emptyList: {
    textAlign: 'center',
    padding: '32px 0',
  },
  listSection: {
    marginBottom: 16,
  },
  listSectionTitle: {
    fontSize: 12,
    fontWeight: 700,
    padding: '6px 10px',
    borderRadius: 6,
    marginBottom: 6,
  },
  titleRed: {
    background: 'rgba(239,68,68,0.12)',
    color: '#f87171',
    border: '1px solid rgba(239,68,68,0.25)',
  },
  titleYellow: {
    background: 'rgba(234,179,8,0.12)',
    color: '#facc15',
    border: '1px solid rgba(234,179,8,0.25)',
  },
  listRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '8px 10px',
    borderBottom: '1px solid var(--border)',
    gap: 8,
  },
  listRowLeft: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    minWidth: 0,
  },
  listRowRight: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 2,
    flexShrink: 0,
  },
  listName: {
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--text)',
  },
  listCat: {
    fontSize: 11,
    color: 'var(--text-muted)',
  },
  listQtyRed: {
    fontSize: 13,
    fontWeight: 700,
    color: '#f87171',
  },
  listQtyYellow: {
    fontSize: 13,
    fontWeight: 700,
    color: '#facc15',
  },
  listMin: {
    fontSize: 11,
    color: 'var(--text-muted)',
  },

  // ── Misc ──
  center: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '50px 0',
  },
  spinner: {
    width: 28,
    height: 28,
    border: '3px solid var(--border)',
    borderTop: '3px solid var(--primary)',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  empty: {
    textAlign: 'center',
    color: 'var(--text-muted)',
    padding: '50px 20px',
    background: 'var(--bg-card)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius)',
  },
};
