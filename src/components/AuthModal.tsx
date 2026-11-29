import React, { useEffect, useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import {
  getMyPortal,
  signInWithGoogle,
  signInWithPhoneOrEmail,
  signUpWithPhone,
  toMozE164,
  type PortalKind,
} from '../supabase';
import { uploadBiInDb, saveProCategoriesInDb } from '../services/supabaseSync';
import { sendOtp, verifyOtp } from '../services/otpClient';
import { MAX_PRO_CATEGORIES } from '../data/dajeitoData';
import { IdDocumentFields, EMPTY_ID_DOCUMENT_DRAFT, validateIdDocumentDraft, type IdDocumentDraft } from './IdDocumentFields';
import { ProCategoryPicker } from './ProCategoryPicker';
import { normalizeIdDocumentNumber } from '../utils/security';

export type AuthMode = 'login' | 'register';

interface AuthModalProps {
  open: boolean;
  mode: AuthMode;
  portal: PortalKind;
  /** Telemóvel/email pré-preenchidos (formulário rápido da página inicial). */
  prefillPhone?: string;
  prefillEmail?: string;
  supportPhone?: string;
  onClose: () => void;
  /** Chamado depois de entrar ou criar conta, com o portal para onde levar o utilizador. */
  onAuthenticated: (portal: PortalKind, isNewAccount: boolean) => void;
  onNotice: (message: string) => void;
}

const PORTALS: { id: PortalKind; title: string; sub: string; emoji: string }[] = [
  { id: 'cliente', title: 'Sou Cliente', sub: 'Preciso de serviços', emoji: '🙋' },
  { id: 'profissional', title: 'Profissional', sub: 'Quero trabalhar', emoji: '🛠️' },
  { id: 'empresa', title: 'Empresa', sub: 'Contratar talentos', emoji: '🏢' },
];

const inputCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#0052cc] focus:outline-none';

const PasswordInput: React.FC<{
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
}> = ({ id, value, onChange, autoComplete }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\s/g, ''))}
        autoComplete={autoComplete}
        className={`${inputCls} pr-20`}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1 text-xs font-bold text-[#0052cc] hover:bg-blue-50"
      >
        {show ? 'Ocultar' : 'Mostrar'}
      </button>
    </div>
  );
};

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  mode: initialMode,
  portal: initialPortal,
  prefillPhone = '',
  prefillEmail = '',
  supportPhone = '',
  onClose,
  onAuthenticated,
  onNotice,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [portal, setPortal] = useState<PortalKind>(initialPortal);
  const [step, setStep] = useState<1 | 2>(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // registo
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [doc, setDoc] = useState<IdDocumentDraft>(EMPTY_ID_DOCUMENT_DRAFT);
  const [sector, setSector] = useState('');
  const [nuit, setNuit] = useState('');

  // OTP (com contingência automática)
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpHint, setOtpHint] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpBusy, setOtpBusy] = useState(false);

  // login
  const [loginId, setLoginId] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showForgot, setShowForgot] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setPortal(initialPortal);
    setStep(1);
    setError(null);
    setPhone(prefillPhone.replace(/\D/g, '').replace(/^258/, ''));
    setEmail(prefillEmail);
    setOtpSent(false);
    setOtpCode('');
    setOtpHint('');
    setOtpVerified(false);
    setShowForgot(false);
  }, [open, initialMode, initialPortal, prefillPhone, prefillEmail]);

  if (!open) return null;

  const isCompany = portal === 'empresa';
  const e164 = toMozE164(phone);

  const resetOtp = () => {
    setOtpSent(false);
    setOtpCode('');
    setOtpHint('');
    setOtpVerified(false);
  };

  const handleSendOtp = async () => {
    setError(null);
    if (!e164) {
      setError('Telemóvel inválido. Use 9 dígitos moçambicanos (ex.: 84 123 4567).');
      return;
    }
    setOtpBusy(true);
    try {
      const result = await sendOtp(e164, 'sms');
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setOtpSent(true);
      setOtpHint(result.message);
      if (result.mode === 'fallback') setOtpCode(result.fallbackCode);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    setError(null);
    if (!e164) return;
    setOtpBusy(true);
    try {
      const result = await verifyOtp(e164, otpCode);
      if (!result.ok) {
        setError(result.error || 'Código incorreto.');
        return;
      }
      setOtpVerified(true);
      setOtpHint('✅ Telemóvel confirmado.');
    } finally {
      setOtpBusy(false);
    }
  };

  const validateStep1 = (): string | null => {
    if (!firstName.trim() || !lastName.trim()) {
      return isCompany ? 'Indique o nome da empresa e o responsável.' : 'Indique o nome e o apelido.';
    }
    if (!e164) return 'O telemóvel (+258) é obrigatório: 9 dígitos, ex.: 84 123 4567.';
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Email inválido (ou deixe em branco).';
    if (password.length < 8) return 'A palavra-passe deve ter pelo menos 8 caracteres, sem espaços.';
    if (password !== passwordConfirm) return 'As palavras-passe não coincidem.';
    if (!otpVerified) return 'Confirme o telemóvel com o código (clique em "Enviar código").';
    return null;
  };

  const createAccount = async () => {
    setBusy(true);
    setError(null);
    try {
      const user = await signUpWithPhone({
        firstName,
        lastName,
        phone,
        email,
        password,
        portal,
        categories: portal === 'profissional' ? categories : [],
        companySector: isCompany ? sector : '',
        companyNuit: isCompany ? nuit : '',
      });
      if (portal === 'profissional') {
        await uploadBiInDb(user.uid, doc.image, doc.type, normalizeIdDocumentNumber(doc.number), doc.expiry);
        await saveProCategoriesInDb(user.uid, categories);
        onNotice(
          `Cadastro enviado! O seu ${doc.type} (validade ${doc.expiry}) aguarda aprovação do administrador antes de começar a receber ofertas.`
        );
      } else if (isCompany) {
        onNotice('Registo de Empresa concluído! Anexe o BI, Passaporte ou DIRE do responsável no painel para ser verificada.');
      } else {
        onNotice('Conta de Cliente criada com sucesso!');
      }
      onAuthenticated(portal, true);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar a conta.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (step === 1) {
      const err = validateStep1();
      if (err) {
        setError(err);
        return;
      }
      if (portal === 'cliente') {
        await createAccount();
      } else {
        setStep(2);
      }
      return;
    }
    // passo 2
    if (portal === 'profissional') {
      if (categories.length === 0) {
        setError('Selecione pelo menos 1 categoria (até 5) para receber notificações.');
        return;
      }
      const docErr = validateIdDocumentDraft(doc);
      if (docErr) {
        setError(docErr);
        return;
      }
    } else if (!sector.trim() || !nuit.trim()) {
      setError('Indique a área de atuação e o NUIT ou Alvará Comercial da empresa.');
      return;
    }
    await createAccount();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!loginId.trim() || !loginPass) {
      setError('Indique o telemóvel ou email e a palavra-passe.');
      return;
    }
    setBusy(true);
    try {
      const user = await signInWithPhoneOrEmail(loginId, loginPass);
      const p = await getMyPortal(user.uid);
      onAuthenticated(p, false);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar.');
    } finally {
      setBusy(false);
    }
  };

  const title = mode === 'login' ? 'Entrar' : 'Criar conta';
  const subtitle =
    mode === 'login'
      ? 'Bem-vindo de volta ao TáFeito'
      : step === 1
        ? portal === 'cliente'
          ? 'Leva menos de um minuto'
          : `Passo 1 de 2 · ${isCompany ? 'dados da empresa' : 'os seus dados'}`
        : portal === 'profissional'
          ? 'Passo 2 de 2 · até 5 categorias e BI, Passaporte ou DIRE'
          : 'Passo 2 de 2 · informações da empresa';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-7">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            {mode === 'register' && step === 2 && (
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  setError(null);
                }}
                aria-label="Voltar"
                className="mt-0.5 rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">{title}</h2>
              <p className="text-sm text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="login-id" className="mb-1 block text-xs font-bold text-slate-700">Telemóvel ou email *</label>
              <input id="login-id" type="text" value={loginId} onChange={(e) => setLoginId(e.target.value)} autoComplete="username" placeholder="84 123 4567" className={inputCls} />
            </div>
            <div>
              <label htmlFor="login-pass" className="mb-1 block text-xs font-bold text-slate-700">Palavra-passe *</label>
              <PasswordInput id="login-pass" value={loginPass} onChange={setLoginPass} autoComplete="current-password" />
            </div>
            <div className="text-right">
              <button type="button" onClick={() => setShowForgot((v) => !v)} className="text-xs font-bold text-[#0052cc] hover:underline">
                Esqueceu a palavra-passe?
              </button>
            </div>
            {showForgot && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                Para repor a palavra-passe, contacte o suporte TáFeito{supportPhone ? ` (${supportPhone})` : ''} a partir do
                telemóvel com que criou a conta.
              </p>
            )}
            <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#0052cc] py-3 text-sm font-bold text-white hover:bg-[#003e9c] disabled:opacity-60">
              {busy ? 'A entrar...' : 'Entrar'}
            </button>
            <button
              type="button"
              onClick={() => void signInWithGoogle().catch(() => setError('Login Google cancelado ou popup bloqueado.'))}
              className="w-full rounded-xl border border-slate-300 bg-white py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              Continuar com Google
            </button>
            <p className="text-center text-sm text-slate-600">
              Ainda não tem conta?{' '}
              <button type="button" onClick={() => { setMode('register'); setStep(1); setError(null); }} className="font-bold text-[#0052cc] hover:underline">
                Criar conta
              </button>
            </p>
          </form>
        ) : (
          <form onSubmit={(e) => void handleRegisterSubmit(e)} className="space-y-4">
            {step === 1 && (
              <>
                <div>
                  <p className="mb-2 text-xs font-bold text-slate-700">Escolha o seu portal:</p>
                  <div className="grid grid-cols-3 gap-2">
                    {PORTALS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={portal === p.id}
                        onClick={() => setPortal(p.id)}
                        className={`rounded-xl border-2 px-2 py-2.5 text-center transition ${
                          portal === p.id ? 'border-[#0052cc] bg-blue-50' : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span className="block text-lg" aria-hidden="true">{p.emoji}</span>
                        <span className="block text-xs font-extrabold text-slate-900">{p.title}</span>
                        <span className="block text-[10px] text-slate-500">{p.sub}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-fname" className="mb-1 block text-xs font-bold text-slate-700">{isCompany ? 'Nome da Empresa *' : 'Nome *'}</label>
                    <input id="reg-fname" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={60} autoComplete="given-name" className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="reg-lname" className="mb-1 block text-xs font-bold text-slate-700">{isCompany ? 'Responsável *' : 'Apelido *'}</label>
                    <input id="reg-lname" value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={60} autoComplete="family-name" className={inputCls} />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-phone" className="mb-1 block text-xs font-bold text-slate-700">Telemóvel *</label>
                  <div className="flex gap-2">
                    <span className="flex items-center rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-600">+258</span>
                    <input
                      id="reg-phone"
                      type="tel"
                      inputMode="numeric"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value.replace(/[^\d\s]/g, '').slice(0, 12));
                        if (otpSent || otpVerified) resetOtp();
                      }}
                      placeholder="84 123 4567"
                      autoComplete="tel-national"
                      className={`${inputCls} flex-1`}
                    />
                    <button
                      type="button"
                      disabled={otpBusy || otpVerified}
                      onClick={() => void handleSendOtp()}
                      className="shrink-0 rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-[#0052cc] hover:bg-blue-100 disabled:opacity-60"
                    >
                      {otpVerified ? 'Confirmado ✓' : otpSent ? 'Reenviar' : 'Enviar código'}
                    </button>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Confirmação rápida (com código automático se o SMS estiver indisponível).
                  </p>
                  {otpSent && !otpVerified && (
                    <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={otpCode}
                          onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="0000"
                          aria-label="Código de 4 dígitos"
                          className="w-24 rounded-lg border border-amber-300 bg-white px-2 py-2 text-center font-mono text-base font-bold tracking-widest focus:border-[#0052cc] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={otpBusy || otpCode.length !== 4}
                          onClick={() => void handleVerifyOtp()}
                          className="rounded-lg bg-[#0052cc] px-3 py-2 text-xs font-bold text-white hover:bg-[#003e9c] disabled:opacity-50"
                        >
                          Confirmar código
                        </button>
                      </div>
                      {otpHint && <p className="mt-2 text-xs text-amber-900">{otpHint}</p>}
                    </div>
                  )}
                  {otpVerified && <p className="mt-1 text-xs font-bold text-emerald-700">{otpHint}</p>}
                </div>

                <div>
                  <label htmlFor="reg-email" className="mb-1 block text-xs font-bold text-slate-700">Email (opcional)</label>
                  <input id="reg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} autoComplete="email" className={inputCls} />
                </div>

                <div>
                  <label htmlFor="reg-pass" className="mb-1 block text-xs font-bold text-slate-700">Palavra-passe *</label>
                  <PasswordInput id="reg-pass" value={password} onChange={setPassword} autoComplete="new-password" />
                  <p className="mt-1 text-[11px] text-slate-500">Mínimo de 8 caracteres, sem espaços.</p>
                </div>
                <div>
                  <label htmlFor="reg-pass2" className="mb-1 block text-xs font-bold text-slate-700">Confirmar palavra-passe *</label>
                  <PasswordInput id="reg-pass2" value={passwordConfirm} onChange={setPasswordConfirm} autoComplete="new-password" />
                </div>
              </>
            )}

            {step === 2 && portal === 'profissional' && (
              <>
                <div>
                  <p className="mb-2 text-xs font-bold text-slate-700">Escolha até {MAX_PRO_CATEGORIES} categorias para receber notificações *</p>
                  <ProCategoryPicker selected={categories} onChange={setCategories} />
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
                  <p className="mb-2 text-sm font-extrabold text-slate-900">Verificação de Identidade (Obrigatória)</p>
                  <IdDocumentFields draft={doc} onChange={setDoc} idPrefix="reg-doc" />
                  <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-900">
                    ⚠️ Só poderá receber ofertas de clientes depois de o administrador aprovar a foto e a data de validade do seu documento.
                  </p>
                </div>
              </>
            )}

            {step === 2 && isCompany && (
              <>
                <div>
                  <label htmlFor="reg-sector" className="mb-1 block text-xs font-bold text-slate-700">Área de Atuação da Empresa *</label>
                  <input id="reg-sector" value={sector} onChange={(e) => setSector(e.target.value)} maxLength={120} placeholder="Ex.: Construção, Limpeza, Informática" className={inputCls} />
                </div>
                <div>
                  <label htmlFor="reg-nuit" className="mb-1 block text-xs font-bold text-slate-700">NUIT ou Alvará Comercial *</label>
                  <input id="reg-nuit" value={nuit} onChange={(e) => setNuit(e.target.value)} maxLength={30} className={inputCls} />
                </div>
              </>
            )}

            <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#0052cc] py-3 text-sm font-bold text-white hover:bg-[#003e9c] disabled:opacity-60">
              {busy
                ? 'A criar conta...'
                : step === 1
                  ? portal === 'cliente'
                    ? 'Criar conta'
                    : portal === 'profissional'
                      ? 'Continuar: categorias e documento'
                      : 'Continuar: perfil da empresa'
                  : 'Enviar para Validação e Concluir'}
            </button>
            <p className="text-center text-sm text-slate-600">
              Já tem conta?{' '}
              <button type="button" onClick={() => { setMode('login'); setError(null); }} className="font-bold text-[#0052cc] hover:underline">
                Entrar
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  );
};
