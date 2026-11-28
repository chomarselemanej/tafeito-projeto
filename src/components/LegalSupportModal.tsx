import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, MapPin, Phone, ShieldAlert, X } from 'lucide-react';
import type { BusinessConfig } from '../types/dajeito';

export type LegalSupportSection =
  | 'suporte'
  | 'contacto'
  | 'termos'
  | 'privacidade'
  | 'cancelamentos'
  | 'eliminar-conta';

interface LegalSupportModalProps {
  section: LegalSupportSection | null;
  businessConfig: BusinessConfig;
  onClose: () => void;
  onConfirmDeleteAccount: (emailOrPhone: string) => void;
}

const TITLES: Record<LegalSupportSection, string> = {
  suporte: 'Suporte ao Cliente & Empresas',
  contacto: 'Contacto Oficial TáFeito',
  termos: 'Termos de Utilização',
  privacidade: 'Política de Privacidade & Proteção de Dados',
  cancelamentos: 'Cancelamentos e Reembolsos',
  'eliminar-conta': 'Eliminar Conta & Dados Pessoais',
};

export const LegalSupportModal: React.FC<LegalSupportModalProps> = ({
  section,
  businessConfig,
  onClose,
  onConfirmDeleteAccount,
}) => {
  const [deleteIdentifier, setDeleteIdentifier] = useState('');
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);
  const [deletedDone, setDeletedDone] = useState(false);

  useEffect(() => {
    if (!section) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [section, onClose]);

  if (!section) return null;

  const handleDeleteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deleteConfirmed || !deleteIdentifier.trim()) return;
    onConfirmDeleteAccount(deleteIdentifier.trim());
    setDeletedDone(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
    >
      <div className="relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={() => {
            setDeletedDone(false);
            setDeleteConfirmed(false);
            setDeleteIdentifier('');
            onClose();
          }}
          aria-label="Fechar janela informativa"
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>

        <h3 id="legal-modal-title" className="pr-8 text-xl font-extrabold text-slate-900">
          {TITLES[section]}
        </h3>

        {(section === 'suporte' || section === 'contacto') && (
          <div className="mt-4 space-y-3 text-sm text-slate-600">
            <p>
              A nossa equipa de apoio em Moçambique atende clientes, profissionais verificados e
              empresas de segunda a sábado, das 07h30 às 19h00.
            </p>
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-800">
                <Phone className="h-4 w-4 text-[#0052cc]" />
                <span>Telefone / WhatsApp: {businessConfig.supportPhone}</span>
                <a
                  href={`https://wa.me/${businessConfig.supportPhone.replace(/\D/g, '').slice(0, 12) || '258879251295'}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-emerald-700"
                >
                  WhatsApp Direto
                </a>
              </p>
              <p className="flex items-center gap-2 font-semibold text-slate-800">
                <Mail className="h-4 w-4 text-[#0052cc]" />
                <span>
                  E-mail:{' '}
                  <a
                    href={`mailto:${businessConfig.supportEmail}`}
                    className="text-[#0052cc] underline"
                  >
                    {businessConfig.supportEmail}
                  </a>
                </span>
              </p>
              <p className="flex items-center gap-2 font-semibold text-slate-800">
                <MapPin className="h-4 w-4 text-[#0052cc]" />
                <span>Escritório: {businessConfig.officeAddress}</span>
              </p>
              <p className="text-slate-500">
                Entidade: {businessConfig.mpesaHolderName} · NUIT {businessConfig.nuit}
              </p>
            </div>
          </div>
        )}

        {section === 'termos' && (
          <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600">
            <p>
              1. <strong>Entidade Responsável:</strong> {businessConfig.mpesaHolderName} (NUIT{' '}
              {businessConfig.nuit}), com sede em {businessConfig.officeAddress}.
            </p>
            <p>
              2. <strong>Intermediação Transparente:</strong> A TáFeito liga clientes a
              prestadores e empresas verificadas com BI ou Passaporte (KYC). Os clientes pedem orçamentos
              gratuitamente e negociam diretamente via WhatsApp.
            </p>
            <p>
              3. <strong>Limite de Profissionais:</strong> Cada pedido validado por OTP aceita no
              máximo 3 desbloqueios de contacto para garantir concorrência justa e resposta rápida.
            </p>
            <p>
              4. <strong>Uso de Moedas &amp; Propriedade Intelectual:</strong> Pacotes de moedas
              adquiridos via M-Pesa, e-Mola ou mKesh destinam-se exclusivamente ao desbloqueio de
              pedidos reais. Marca e plataforma protegidas por direitos de autor (&copy; 2026
              TáFeito).
            </p>
            <p>
              5. <strong>Responsabilidade:</strong> A TáFeito é intermediária. Não garante preço,
              qualidade ou resultado dos serviços, que são combinados entre cliente e profissional.
              Contas com dados falsos, pedidos de spam ou abuso podem ser suspensas.
            </p>
            <p>
              6. <strong>Avaliações:</strong> Os clientes podem avaliar o profissional após o
              serviço. Avaliações falsas ou ofensivas podem ser removidas.
            </p>
            <p>
              Versão completa:{' '}
              <a href="/termos.html" className="text-[#0052cc] underline">
                Termos de Uso
              </a>
              .
            </p>
          </div>
        )}

        {section === 'privacidade' && (
          <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600">
            <p>
              1. <strong>Recolha Mínima de Dados:</strong> Recolhemos apenas nome, telefone,
              localização por bairro e descrição do serviço estritamente necessários para ligar o
              pedido aos prestadores.
            </p>
            <p>
              2. <strong>Mascaramento &amp; KYC:</strong> Os telefones dos clientes ficam ocultos no
              servidor e só são revelados aos profissionais verificados que desbloquearem o pedido
              (máx. 3 vagas). Documentos de identidade (BI ou Passaporte) são validados exclusivamente pela equipa TáFeito.
            </p>
            <p>
              3. <strong>Cookies &amp; Estatísticas:</strong> Usamos cookies essenciais para a sessão e
              segurança. Só com o seu consentimento usamos o Google Analytics para estatísticas
              anónimas de visitas (IP anonimizado, sem sinais de publicidade). Não usamos pixels
              publicitários. Pode recusar no banner e a app funciona na mesma.
            </p>
            <p>
              4. <strong>Direitos do Titular &amp; Eliminação:</strong> Pode solicitar acesso,
              correção ou eliminação definitiva dos seus dados através da opção &ldquo;Eliminar
              Conta&rdquo; ou por e-mail para{' '}
              <a href={`mailto:${businessConfig.supportEmail}`} className="text-[#0052cc] underline">
                {businessConfig.supportEmail}
              </a>
              .
            </p>
            <p>
              5. <strong>Serviços de Terceiros:</strong> Usamos o Supabase (autenticação com Google e
              armazenamento de dados) e operadores de pagamento móvel (M-Pesa, e-Mola). Não vendemos os
              seus dados.
            </p>
            <p>
              6. <strong>Conservação &amp; Menores:</strong> Guardamos os dados enquanto a conta
              existir ou for necessário por obrigação legal. A plataforma destina-se a maiores de
              18 anos.
            </p>
            <p>
              Versão completa:{' '}
              <a href="/privacidade.html" className="text-[#0052cc] underline">
                Política de Privacidade
              </a>
              .
            </p>
          </div>
        )}

        {section === 'cancelamentos' && (
          <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600">
            <p>
              <strong>Para Clientes:</strong> Pode concluir ou cancelar o acompanhamento do pedido
              na página principal sem custos, taxas ou fidelização.
            </p>
            <p>
              <strong>Para Profissionais / Empresas:</strong> Caso um pedido desbloqueado apresente
              número inexistente, falso ou spam, utilize o botão <em>Denunciar</em> no cartão do
              pedido para revisão pela equipa operacional da TáFeito e reembolso de moedas quando
              aplicável.
            </p>
          </div>
        )}

        {section === 'eliminar-conta' && (
          <div className="mt-4">
            {deletedDone ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center">
                <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-600" />
                <p className="text-sm font-bold text-emerald-800">
                  Pedido de eliminação registado
                </p>
                <p className="mt-1 text-xs text-emerald-700">
                  Os dados locais da sessão foram limpos e a equipa removerá o registo associado a{' '}
                  <strong>{deleteIdentifier}</strong> no prazo legal.
                </p>
              </div>
            ) : (
              <form onSubmit={handleDeleteSubmit} className="space-y-3 text-xs text-slate-600">
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <p>
                    Ao confirmar, os dados da sua sessão local serão removidos e o pedido de
                    eliminação definitiva será processado pela equipa TáFeito.
                  </p>
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    Telefone (+258) ou E-mail da conta
                  </label>
                  <input
                    type="text"
                    required
                    value={deleteIdentifier}
                    onChange={(e) => setDeleteIdentifier(e.target.value)}
                    placeholder="Ex: +258 84 123 4567 ou email@dominio.co.mz"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                  />
                </div>
                <label className="flex items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={deleteConfirmed}
                    onChange={(e) => setDeleteConfirmed(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Confirmo que pretendo eliminar a conta e os meus dados.</span>
                </label>
                <button
                  type="submit"
                  disabled={!deleteConfirmed || !deleteIdentifier.trim()}
                  className="w-full rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-50"
                >
                  Confirmar Eliminação de Conta
                </button>
              </form>
            )}
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
