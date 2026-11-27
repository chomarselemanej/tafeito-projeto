import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  MapPin,
  MessageCircle,
  PlusCircle,
  Search,
  Send,
  Users,
  XCircle,
} from 'lucide-react';
import { MOZ_HIERARCHICAL_LOCATIONS } from '../data/dajeitoData';
import { formatIsoDatePt, FullCalendarPicker, getTodayIso } from './FullCalendarPicker';
import type {
  ApplicationStatus,
  CompanyJobVacancy,
  ContractType,
  JobApplication,
} from '../types/dajeito';

interface ModoEmpresaRecruitmentProps {
  companyDefaultName: string;
  vacancies: CompanyJobVacancy[];
  applications: JobApplication[];
  onPublishVacancy: (vacancy: CompanyJobVacancy) => void;
  onToggleVacancyStatus: (vacancyId: string) => void;
  onSubmitApplication: (application: JobApplication) => void;
  onUpdateApplicationStatus: (
    applicationId: string,
    status: ApplicationStatus,
    interviewDate?: string
  ) => void;
  onBackToClient: () => void;
}

const CONTRACT_TYPES: ContractType[] = [
  'Tempo Inteiro',
  'Meio Período',
  'Temporário / Obra',
  'Prestação de Serviços',
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export const ModoEmpresaRecruitment: React.FC<ModoEmpresaRecruitmentProps> = ({
  companyDefaultName,
  vacancies,
  applications,
  onPublishVacancy,
  onToggleVacancyStatus,
  onSubmitApplication,
  onUpdateApplicationStatus,
  onBackToClient,
}) => {
  const [subTab, setSubTab] = useState<'nova-vaga' | 'candidatos' | 'ver-vagas'>('nova-vaga');

  // Nova vaga form state
  const [companyName, setCompanyName] = useState(companyDefaultName || '');
  const [title, setTitle] = useState('');
  const [province, setProvince] = useState('Maputo Cidade');
  const [cityZone, setCityZone] = useState('Polana Cimento');
  const [duration, setDuration] = useState('6 meses');
  const [minExperience, setMinExperience] = useState('1 ano');
  const [contractType, setContractType] = useState<ContractType>('Tempo Inteiro');
  const [salaryMzn, setSalaryMzn] = useState('18.000 MT / mês');
  const [description, setDescription] = useState('');
  const [publishNotice, setPublishNotice] = useState<string | null>(null);

  // Candidatos filter state
  const [appFilter, setAppFilter] = useState<'Todos' | ApplicationStatus>('Todos');
  const [interviewDates, setInterviewDates] = useState<Record<string, string>>({});
  const [openCalendarAppId, setOpenCalendarAppId] = useState<string | null>(null);

  // Ver vagas (Mercado nacional) state
  const [marketSearch, setMarketSearch] = useState('');
  const [marketProvince, setMarketProvince] = useState('Todas');
  const [applyingJobId, setApplyingJobId] = useState<string | null>(null);
  const [candidateName, setCandidateName] = useState('');
  const [candidatePhone, setCandidatePhone] = useState('');
  const [candidateProvince, setCandidateProvince] = useState('Maputo Cidade');
  const [candidateExperience, setCandidateExperience] = useState('2 anos');
  const [candidateNote, setCandidateNote] = useState('');
  const [applySuccess, setApplySuccess] = useState<string | null>(null);

  const openVacancies = useMemo(
    () => vacancies.filter((v) => v.status === 'Aberta'),
    [vacancies]
  );

  const pendingAppsCount = useMemo(
    () => applications.filter((a) => a.status === 'Pendente').length,
    [applications]
  );

  const filteredApplications = useMemo(() => {
    if (appFilter === 'Todos') return applications;
    return applications.filter((a) => a.status === appFilter);
  }, [applications, appFilter]);

  const filteredMarketVacancies = useMemo(() => {
    const q = marketSearch.trim().toLowerCase();
    return openVacancies.filter((v) => {
      const matchesProv = marketProvince === 'Todas' || v.province === marketProvince;
      const matchesQ =
        !q ||
        v.title.toLowerCase().includes(q) ||
        v.companyName.toLowerCase().includes(q) ||
        v.cityZone.toLowerCase().includes(q);
      return matchesProv && matchesQ;
    });
  }, [openVacancies, marketProvince, marketSearch]);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const newVacancy: CompanyJobVacancy = {
      id: `vaga-${Date.now()}`,
      companyName: companyName.trim() || companyDefaultName || 'Empresa TáFeito',
      title: title.trim(),
      province,
      cityZone: cityZone.trim() || 'Centro',
      duration: duration.trim() || '6 meses',
      minExperience: minExperience.trim() || '1 ano',
      contractType,
      salaryMzn: salaryMzn.trim() || 'A combinar',
      description:
        description.trim() ||
        'Oportunidade publicada via Modo Empresa TáFeito para candidatos verificados em Moçambique.',
      status: 'Aberta',
      createdAtLabel: 'Agora mesmo',
    };

    onPublishVacancy(newVacancy);
    setTitle('');
    setDescription('');
    setPublishNotice(`Vaga "${newVacancy.title}" publicada com sucesso em ${newVacancy.province}!`);
    setTimeout(() => setPublishNotice(null), 4000);
  };

  const handleApply = (e: React.FormEvent, vacancy: CompanyJobVacancy) => {
    e.preventDefault();
    if (!candidateName.trim() || !candidatePhone.trim()) return;

    const newApp: JobApplication = {
      id: `cand-${Date.now()}`,
      jobId: vacancy.id,
      jobTitle: vacancy.title,
      companyName: vacancy.companyName,
      candidateName: candidateName.trim(),
      phone: candidatePhone.trim(),
      province: candidateProvince,
      experience: candidateExperience.trim() || '1 ano',
      note: candidateNote.trim() || 'Disponível para entrevista imediata.',
      status: 'Pendente',
      createdAtLabel: 'Agora mesmo',
    };

    onSubmitApplication(newApp);
    setApplyingJobId(null);
    setCandidateName('');
    setCandidatePhone('');
    setCandidateNote('');
    setApplySuccess(`Candidatura enviada para "${vacancy.title}"!`);
    setTimeout(() => setApplySuccess(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* Cabeçalho Modo Empresa · Recrutamento & Vagas */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-bold text-[#0052cc]">
            Modo Empresa · Recrutamento &amp; Vagas em Moçambique
          </p>
          <h2 className="mt-0.5 text-2xl font-extrabold text-slate-900">
            {getGreeting()}, {companyDefaultName.split(' ')[0] || 'Empresa'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSubTab('candidatos')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <Users className="h-4 w-4 text-[#0052cc]" />
            <span>Candidatos ({pendingAppsCount} pendentes)</span>
          </button>
          <button
            type="button"
            onClick={onBackToClient}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeftRight className="h-4 w-4 text-slate-500" />
            <span>Modo Cliente</span>
          </button>
        </div>
      </div>

      {/* Sub-navegação interna (Nova vaga · Candidatos · Ver Vagas) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab('nova-vaga')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'nova-vaga'
                ? 'bg-[#0052cc] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Nova vaga
          </button>
          <button
            type="button"
            onClick={() => setSubTab('candidatos')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'candidatos'
                ? 'bg-[#0052cc] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Candidatos ({applications.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ver-vagas')}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === 'ver-vagas'
                ? 'bg-[#0052cc] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Ver Vagas ({openVacancies.length})
          </button>
        </div>
      </div>

      {/* 3 Cartões de Métricas (idêntico ao modelo Modo Empresa) */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Vagas publicadas pela empresa</p>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#0052cc]">
            {openVacancies.length} abertas
          </p>
          <p className="mt-1 text-xs text-slate-400">{vacancies.length} no total</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Candidaturas recebidas</p>
          <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900">
            {applications.length}
          </p>
          <button
            type="button"
            onClick={() => setSubTab('candidatos')}
            className="mt-1 text-xs font-semibold text-[#0052cc] hover:underline"
          >
            Gerir entrevistas e contratações &rarr;
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Mercado nacional TáFeito</p>
          <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900">
            {openVacancies.length} vagas ativas
          </p>
          <button
            type="button"
            onClick={() => setSubTab('ver-vagas')}
            className="mt-1 text-xs font-semibold text-[#0052cc] hover:underline"
          >
            Ver vagas &amp; Candidatar-se &rarr;
          </button>
        </div>
      </div>

      {publishNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          <span>{publishNotice}</span>
        </div>
      )}

      {applySuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          <span>{applySuccess}</span>
        </div>
      )}

      {/* SUB-ABA 1: NOVA VAGA + LISTA DE VAGAS PUBLICADAS */}
      {subTab === 'nova-vaga' && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Formulário: Publicar nova oportunidade */}
          <form
            onSubmit={handlePublish}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div className="mb-4 flex items-start gap-2.5">
              <PlusCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#0052cc]" />
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Publicar nova oportunidade
                </h3>
                <p className="text-xs text-slate-500">
                  Visível em tempo real para candidatos e profissionais verificados nas 11 províncias.
                </p>
              </div>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Nome da empresa
                </label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Ex.: Construções Maputo Lda"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Título da vaga
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: Eletricista Industrial / Auxiliar"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Província (11 províncias)
                </label>
                <select
                  value={province}
                  onChange={(e) => {
                    const nextP = e.target.value;
                    setProvince(nextP);
                    const found = MOZ_HIERARCHICAL_LOCATIONS.find((l) => l.province === nextP);
                    if (found?.cities[0]?.neighborhoods[0]) {
                      setCityZone(found.cities[0].neighborhoods[0]);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                >
                  {MOZ_HIERARCHICAL_LOCATIONS.map((loc) => (
                    <option key={loc.province} value={loc.province}>
                      {loc.province}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Cidade / Zona
                </label>
                <input
                  type="text"
                  value={cityZone}
                  onChange={(e) => setCityZone(e.target.value)}
                  placeholder="Polana Cimento"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Duração</label>
                <input
                  type="text"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="6 meses"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Experiência mínima
                </label>
                <input
                  type="text"
                  value={minExperience}
                  onChange={(e) => setMinExperience(e.target.value)}
                  placeholder="1 ano"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Tipo de contratação
                </label>
                <select
                  value={contractType}
                  onChange={(e) => setContractType(e.target.value as ContractType)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                >
                  {CONTRACT_TYPES.map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Salário / Remuneração (MT)
                </label>
                <input
                  type="text"
                  value={salaryMzn}
                  onChange={(e) => setSalaryMzn(e.target.value)}
                  placeholder="Ex.: 18.000 MT / mês"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3.5">
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Descrição e requisitos da vaga
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descreva responsabilidades, horário e requisitos..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0052cc] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="mt-4 w-full rounded-xl bg-[#0052cc] py-3 text-sm font-bold text-white transition hover:bg-[#003e9c]"
            >
              Publicar vaga
            </button>
          </form>

          {/* Direita: As suas vagas publicadas */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4">
              <h3 className="text-base font-extrabold text-slate-900">
                As suas vagas publicadas ({vacancies.length})
              </h3>
              <p className="text-xs text-slate-500">
                Encerre ou reabra oportunidades a qualquer momento
              </p>
            </div>

            {vacancies.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center">
                <Building2 className="mb-3 h-8 w-8 text-[#0052cc]/60" />
                <p className="text-sm font-bold text-slate-800">Ainda não publicou vagas</p>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  Preencha o formulário ao lado para publicar a primeira oportunidade da sua
                  empresa.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {vacancies.map((v) => {
                  const appsForJob = applications.filter((a) => a.jobId === v.id).length;
                  return (
                    <div
                      key={v.id}
                      className="rounded-xl border border-slate-200 p-4 transition hover:border-blue-200"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-extrabold text-slate-900">{v.title}</h4>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                v.status === 'Aberta'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {v.status}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {v.companyName} · {v.province} ({v.cityZone})
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleVacancyStatus(v.id)}
                          className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          {v.status === 'Aberta' ? 'Encerrar' : 'Reabrir'}
                        </button>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-slate-600">
                        <span className="rounded bg-slate-100 px-2 py-0.5">{v.contractType}</span>
                        <span className="rounded bg-slate-100 px-2 py-0.5">
                          Duração: {v.duration}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5">
                          Exp: {v.minExperience}
                        </span>
                        <span className="rounded bg-blue-50 px-2 py-0.5 font-bold text-[#003e9c]">
                          {v.salaryMzn}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                        <span className="text-slate-400">{v.createdAtLabel}</span>
                        <button
                          type="button"
                          onClick={() => setSubTab('candidatos')}
                          className="font-bold text-[#0052cc] hover:underline"
                        >
                          {appsForJob} candidatura(s) &rarr;
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-ABA 2: CANDIDATOS & ENTREVISTAS */}
      {subTab === 'candidatos' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Gestão de Candidaturas &amp; Entrevistas
              </h3>
              <p className="text-xs text-slate-500">
                Agende entrevistas, contrate ou contacte candidatos pelo WhatsApp.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['Todos', 'Pendente', 'Entrevista', 'Contratado', 'Recusado'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setAppFilter(st)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                      appFilter === st
                        ? 'bg-[#0052cc] text-white'
                        : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>
          </div>

          {filteredApplications.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
              <Users className="mx-auto mb-2 h-7 w-7 text-slate-400" />
              <p className="text-sm font-bold text-slate-700">Sem candidaturas neste filtro</p>
              <p className="mt-1 text-xs text-slate-500">
                Publique vagas em &ldquo;Nova vaga&rdquo; ou teste uma candidatura em &ldquo;Ver
                Vagas&rdquo;.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredApplications.map((app) => {
                const digits = app.phone.replace(/\D/g, '');
                const msisdn = digits.startsWith('258') ? digits : `258${digits}`;
                const waUrl = `https://wa.me/${msisdn}?text=${encodeURIComponent(
                  `Olá ${app.candidateName}, vimos a sua candidatura para "${app.jobTitle}" na TáFeito.`
                )}`;
                const dateDraft = interviewDates[app.id] ?? app.interviewDate ?? '';

                return (
                  <div
                    key={app.id}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-sm font-extrabold text-slate-900">
                            {app.candidateName}
                          </h4>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              app.status === 'Contratado'
                                ? 'bg-emerald-50 text-emerald-700'
                                : app.status === 'Entrevista'
                                  ? 'bg-blue-50 text-[#0052cc]'
                                  : app.status === 'Recusado'
                                    ? 'bg-red-50 text-red-700'
                                    : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {app.status}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs font-semibold text-[#003e9c]">
                          Vaga: {app.jobTitle} ({app.companyName})
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {app.phone} · {app.province} · Experiência: {app.experience}
                        </p>
                        <p className="mt-1 text-xs text-slate-700">{app.note}</p>
                        {app.interviewDate && (
                          <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[#0052cc]">
                            <CalendarClock className="h-3.5 w-3.5" />
                            Entrevista marcada: {app.interviewDate}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenCalendarAppId((prev) => (prev === app.id ? null : app.id))
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <CalendarClock className="h-3.5 w-3.5 text-[#0052cc]" />
                          <span>
                            {dateDraft ? formatIsoDatePt(dateDraft) : 'Escolher no calendário'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateApplicationStatus(
                              app.id,
                              'Entrevista',
                              dateDraft || 'A combinar'
                            )
                          }
                          className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#0052cc] hover:bg-blue-100"
                        >
                          Agendar Entrevista
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateApplicationStatus(app.id, 'Contratado')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Contratar
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateApplicationStatus(app.id, 'Recusado')}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Recusar
                        </button>
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      </div>
                    </div>
                    {openCalendarAppId === app.id && (
                      <div className="mt-3 max-w-sm">
                        <FullCalendarPicker
                          compact
                          label={`Calendário para entrevista · ${app.candidateName}`}
                          value={dateDraft}
                          minDate={getTodayIso()}
                          onChange={(iso) => {
                            setInterviewDates((prev) => ({
                              ...prev,
                              [app.id]: iso,
                            }));
                            setOpenCalendarAppId(null);
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-ABA 3: VER VAGAS (MERCADO NACIONAL TÁFEITO) */}
      {subTab === 'ver-vagas' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
            <div className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={marketSearch}
                onChange={(e) => setMarketSearch(e.target.value)}
                placeholder="Pesquisar vaga, empresa ou bairro..."
                className="w-full text-sm outline-none"
              />
            </div>
            <select
              value={marketProvince}
              onChange={(e) => setMarketProvince(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700"
            >
              <option value="Todas">Todas as 11 províncias</option>
              {MOZ_HIERARCHICAL_LOCATIONS.map((loc) => (
                <option key={loc.province} value={loc.province}>
                  {loc.province}
                </option>
              ))}
            </select>
          </div>

          {filteredMarketVacancies.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
              <Briefcase className="mx-auto mb-2 h-8 w-8 text-slate-400" />
              <p className="text-sm font-bold text-slate-800">
                Nenhuma vaga ativa encontrada neste momento
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Publique uma nova oportunidade no separador &ldquo;Nova vaga&rdquo;.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredMarketVacancies.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="rounded-md bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-[#003e9c]">
                          {v.contractType}
                        </span>
                        <h4 className="mt-2 text-base font-extrabold text-slate-900">{v.title}</h4>
                        <p className="text-xs font-semibold text-slate-600">{v.companyName}</p>
                      </div>
                      <span className="text-sm font-extrabold text-emerald-700">{v.salaryMzn}</span>
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                      {v.description}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#0052cc]" />
                        {v.province} · {v.cityZone}
                      </span>
                      <span>⏱ Duração: {v.duration}</span>
                      <span>🎓 Exp: {v.minExperience}</span>
                    </div>
                  </div>

                  {applyingJobId === v.id ? (
                    <form
                      onSubmit={(e) => handleApply(e, v)}
                      className="mt-4 space-y-2.5 rounded-xl border border-blue-200 bg-blue-50/50 p-3.5"
                    >
                      <p className="text-xs font-extrabold text-slate-900">
                        Enviar candidatura para {v.title}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          required
                          value={candidateName}
                          onChange={(e) => setCandidateName(e.target.value)}
                          placeholder="Seu nome completo"
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="tel"
                          required
                          value={candidatePhone}
                          onChange={(e) => setCandidatePhone(e.target.value)}
                          placeholder="WhatsApp (+258 84...)"
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <select
                          value={candidateProvince}
                          onChange={(e) => setCandidateProvince(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        >
                          {MOZ_HIERARCHICAL_LOCATIONS.map((loc) => (
                            <option key={loc.province} value={loc.province}>
                              {loc.province}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={candidateExperience}
                          onChange={(e) => setCandidateExperience(e.target.value)}
                          placeholder="Experiência (ex: 2 anos)"
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <input
                        type="text"
                        value={candidateNote}
                        onChange={(e) => setCandidateNote(e.target.value)}
                        placeholder="Breve apresentação / disponibilidade"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setApplyingJobId(null)}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-600"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0052cc] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#003e9c]"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Confirmar Candidatura
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setApplyingJobId(v.id)}
                      className="mt-4 w-full rounded-xl bg-[#0052cc] py-2.5 text-xs font-bold text-white transition hover:bg-[#003e9c]"
                    >
                      Candidatar-se à Vaga
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
