import React, { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Crosshair, KeyRound, MapPin, Search, Sparkles, X } from 'lucide-react';
import { ALL_61_SPECIALTIES, MOZ_HIERARCHICAL_LOCATIONS } from '../data/dajeitoData';
import { searchMozNeighborhoods } from '../utils/mozLocations';
import { formatIsoDatePt, FullCalendarPicker, getTodayIso } from './FullCalendarPicker';
import type {
  LeadItem,
  LeadUrgency,
  MaterialsProvider,
  SpaceType,
  SpecialtyItem,
} from '../types/dajeito';

export interface PrefillLocationData {
  province?: string;
  city?: string;
  bairro?: string;
  addressReference?: string;
  latitude?: number;
  longitude?: number;
  gpsAccuracyMeters?: number;
}

interface QuoteModalProps {
  open: boolean;
  prefillService: string;
  prefillCity: string;
  prefillLocation?: PrefillLocationData;
  specialties?: SpecialtyItem[];
  onClose: () => void;
  onSubmitLead: (lead: LeadItem) => void;
  onSwitchToEmpresa: () => void;
}

const SPACE_TYPES: SpaceType[] = ['Casa', 'Apartamento', 'Escritório/Comércio'];
const URGENCIES: LeadUrgency[] = [
  'Urgente',
  'Próximos 7 dias',
  'Próximos 30 dias',
  'Apenas pesquisando',
];
const MATERIALS_OPTIONS: MaterialsProvider[] = ['Cliente fornece', 'Profissional fornece'];

export const QuoteModal: React.FC<QuoteModalProps> = ({
  open,
  prefillService,
  prefillCity,
  prefillLocation,
  specialties = ALL_61_SPECIALTIES,
  onClose,
  onSubmitLead,
  onSwitchToEmpresa,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedSpecialtyId, setSelectedSpecialtyId] = useState<string>('');
  const [service, setService] = useState('');
  const [spaceType, setSpaceType] = useState<SpaceType>('Casa');
  const [materialsProvider, setMaterialsProvider] = useState<MaterialsProvider>('Profissional fornece');
  const [description, setDescription] = useState('');

  const [province, setProvince] = useState('Maputo Cidade');
  const [city, setCity] = useState('KaMpfumo (Centro)');
  const [bairro, setBairro] = useState('Polana Cimento A');
  const [addressReference, setAddressReference] = useState('');
  const [locationQuery, setLocationQuery] = useState('');
  const [gpsCoords, setGpsCoords] = useState<{
    lat: number;
    lng: number;
    accuracy?: number;
  } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);

  const [urgency, setUrgency] = useState<LeadUrgency>('Urgente');
  const [preferredDate, setPreferredDate] = useState<string>('');
  const [preferredTimeSlot, setPreferredTimeSlot] = useState<string>('Horário flexível');

  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('');
  const [otpChannel, setOtpChannel] = useState<'sms' | 'whatsapp'>('sms');
  const [otpSent, setOtpSent] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [otpHint, setOtpHint] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);

  const provinceNode = useMemo(
    () =>
      MOZ_HIERARCHICAL_LOCATIONS.find((p) => p.province === province) ??
      MOZ_HIERARCHICAL_LOCATIONS[0],
    [province]
  );

  const cityNode = useMemo(
    () => provinceNode?.cities.find((c) => c.city === city) ?? provinceNode?.cities[0],
    [provinceNode, city]
  );

  const quickLocationHits = useMemo(
    () => searchMozNeighborhoods(locationQuery, 8),
    [locationQuery]
  );

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setService(prefillService);
    const foundSpec = specialties.find(
      (s) => s.name.toLowerCase() === prefillService.toLowerCase()
    );
    setSelectedSpecialtyId(foundSpec?.id ?? '');
    setSpaceType('Casa');
    setMaterialsProvider('Profissional fornece');
    setDescription('');

    const targetCityStr = prefillLocation?.city || prefillCity || '';
    const cityMatchProvince =
      (prefillLocation?.province
        ? MOZ_HIERARCHICAL_LOCATIONS.find((p) => p.province === prefillLocation.province)
        : undefined) ??
      MOZ_HIERARCHICAL_LOCATIONS.find(
        (p) =>
          p.province.toLowerCase().includes(targetCityStr.toLowerCase()) ||
          p.cities.some((c) => c.city.toLowerCase().includes(targetCityStr.toLowerCase()))
      ) ??
      MOZ_HIERARCHICAL_LOCATIONS[0];
    setProvince(cityMatchProvince.province);
    const matchedCity =
      cityMatchProvince.cities.find((c) =>
        c.city.toLowerCase().includes(targetCityStr.toLowerCase())
      ) ?? cityMatchProvince.cities[0];
    setCity(matchedCity?.city ?? '');
    setBairro(prefillLocation?.bairro || matchedCity?.neighborhoods[0] || 'Centro');
    setAddressReference(prefillLocation?.addressReference || '');
    setLocationQuery('');
    setGpsCoords(
      typeof prefillLocation?.latitude === 'number' &&
        typeof prefillLocation?.longitude === 'number'
        ? {
            lat: prefillLocation.latitude,
            lng: prefillLocation.longitude,
            accuracy: prefillLocation.gpsAccuracyMeters,
          }
        : null
    );
    setGpsLoading(false);
    setGpsMessage(
      typeof prefillLocation?.latitude === 'number'
        ? `Localização GPS detetada (${prefillLocation.bairro || matchedCity?.city || cityMatchProvince.province}).`
        : null
    );

    setUrgency('Urgente');
    setPreferredDate('');
    setPreferredTimeSlot('Horário flexível');
    setClientName('');
    setPhone('');
    setOtpChannel('sms');
    setOtpSent(false);
    setOtpSending(false);
    setOtpVerifying(false);
    setOtpHint(null);
    setOtpCode('');
    setOtpError(null);
    setAiNote(null);
  }, [open, prefillService, prefillCity, prefillLocation, specialties]);

  const groupedSpecialties = useMemo(() => {
    const groups: Record<string, SpecialtyItem[]> = {};
    for (const s of specialties) {
      if (!groups[s.categoryName]) groups[s.categoryName] = [];
      groups[s.categoryName].push(s);
    }
    return groups;
  }, [specialties]);

  if (!open) return null;

  const handleAiDetect = async () => {
    const query = `${service} ${description}`.trim();
    if (query.length < 4) return;
    setAiLoading(true);
    setAiNote(null);
    try {
      const res = await fetch('/api/ai/suggest-service', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ description: query }),
      });
      const data = (await res.json()) as {
        categoryName?: string;
        reason?: string;
      };
      if (res.ok && data.categoryName) {
        setService(data.categoryName);
        setAiNote(data.reason || null);
      }
    } catch {
      // ignore if offline
    } finally {
      setAiLoading(false);
    }
  };

  const handleGoToStep = (target: 1 | 2 | 3) => {
    if (target === 2 && !service.trim()) {
      setService('Serviço Geral');
    }
    setOtpError(null);
    setStep(target);
  };

  const handleSendOtp = async () => {
    if (!phone.trim() || phone.replace(/\D/g, '').length < 9) {
      setOtpError('Introduza um número de telemóvel válido com 9 dígitos.');
      return;
    }
    setOtpError(null);
    setOtpSending(true);
    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ phone, channel: otpChannel }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setOtpError(data.error || 'Erro ao enviar código OTP.');
        return;
      }
      setOtpSent(true);
      setOtpHint(
        data.message ||
          'Código enviado! Introduza os 4 dígitos recebidos para validar o seu contacto.'
      );
    } catch {
      setOtpError('Erro de ligação ao enviar o código OTP.');
    } finally {
      setOtpSending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError(null);

    if (!otpSent) {
      setOtpError('Clique em "Enviar OTP" para receber e validar o código de 4 dígitos.');
      return;
    }

    if (otpCode.trim().length !== 4) {
      setOtpError('Introduza os 4 dígitos do código OTP recebido.');
      return;
    }

    setOtpVerifying(true);
    try {
      const res = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ phone, code: otpCode.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setOtpError(data.error || 'Código OTP inválido ou expirado.');
        return;
      }
    } catch {
      setOtpError('Erro de ligação ao validar o código OTP.');
      return;
    } finally {
      setOtpVerifying(false);
    }

    const cleanPhone = phone.trim() || '+258 84 000 0000';
    const formattedPhone = cleanPhone.startsWith('+') ? cleanPhone : `+258 ${cleanPhone}`;
    const matchedSpec =
      specialties.find((s) => s.id === selectedSpecialtyId) ||
      specialties.find((s) => s.name.toLowerCase() === service.trim().toLowerCase());

    const costCoins = matchedSpec?.unlockCostCoins ?? 8;

    const formattedUrgency = preferredDate
      ? `Data: ${formatIsoDatePt(preferredDate)} · ${preferredTimeSlot}`
      : urgency;

    const newLead: LeadItem = {
      id: `lead-${Date.now()}`,
      service: service.trim() || 'Serviço Geral',
      specialtyId: matchedSpec?.id,
      description: description.trim() || 'Pedido enviado via TáFeito.',
      province,
      city,
      bairro: bairro.trim() || 'Centro',
      ...(addressReference.trim() ? { addressReference: addressReference.trim() } : {}),
      ...(gpsCoords
        ? {
            latitude: Number(gpsCoords.lat.toFixed(6)),
            longitude: Number(gpsCoords.lng.toFixed(6)),
            ...(typeof gpsCoords.accuracy === 'number'
              ? { gpsAccuracyMeters: Math.round(gpsCoords.accuracy) }
              : {}),
          }
        : {}),
      spaceType,
      materialsProvider,
      urgency: formattedUrgency,
      ...(preferredDate ? { preferredDate } : {}),
      ...(preferredDate ? { preferredTimeSlot } : {}),
      clientName: clientName.trim() || 'Cliente Moçambique',
      phone: formattedPhone,
      otpValidated: true,
      unlockCost: costCoins * 5,
      unlockCostCoins: costCoins,
      unlocked: false,
      unlocksCount: 0,
      maxUnlocks: 3,
      unlockedByNames: [],
      status: 'open',
      timeAgo: 'Agora mesmo',
    };
    onSubmitLead(newLead);
    setStep(4);
  };

  const handleDetectGps = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsMessage('O seu navegador não suporta deteção automática por GPS.');
      return;
    }
    setGpsLoading(true);
    setGpsMessage('A obter localização GPS de alta precisão...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setGpsCoords({ lat: latitude, lng: longitude, accuracy });
        try {
          const resp = await fetch(
            `/api/location/reverse?lat=${encodeURIComponent(latitude)}&lng=${encodeURIComponent(longitude)}`
          );
          if (resp.ok) {
            const data = (await resp.json()) as {
              province?: string;
              city?: string;
              bairro?: string;
              addressSuggestion?: string;
              distanceKm?: number;
            };
            if (data.province) setProvince(data.province);
            if (data.city) setCity(data.city);
            if (data.bairro) setBairro(data.bairro);
            if (data.addressSuggestion && !addressReference.trim()) {
              setAddressReference(data.addressSuggestion);
            }
            setGpsMessage(
              `GPS confirmado (±${Math.round(accuracy)}m): ${data.bairro || data.city || ''} · ${data.province || ''}`
            );
          } else {
            setGpsMessage(
              `Coordenadas GPS confirmadas (${latitude.toFixed(5)}, ${longitude.toFixed(5)}).`
            );
          }
        } catch {
          setGpsMessage(
            `Coordenadas GPS confirmadas (${latitude.toFixed(5)}, ${longitude.toFixed(5)}).`
          );
        } finally {
          setGpsLoading(false);
        }
      },
      () => {
        setGpsLoading(false);
        setGpsMessage('Não foi possível obter o GPS. Verifique as permissões de localização ou pesquise o bairro abaixo.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const stepLabel =
    step === 1
      ? 'Passo 1 de 3'
      : step === 2
        ? 'Passo 2 de 3'
        : step === 3
          ? 'Passo 3 de 3'
          : 'Concluído';
  const progressWidth = step === 1 ? '33%' : step === 2 ? '66%' : '100%';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:text-slate-700"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Barra de Progresso */}
        <div className="mb-5">
          <div className="mb-1.5 flex justify-between text-xs font-semibold text-[#0052cc]">
            <span>{stepLabel}</span>
            <span>Pedido de Orçamento Gratuito</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-[#0052cc] transition-all duration-300"
              style={{ width: progressWidth }}
            />
          </div>
        </div>

        {/* Passo 1 */}
        {step === 1 && (
          <div>
            <h3 className="mb-1 text-xl font-extrabold text-slate-900">
              O que precisa que seja feito?
            </h3>
            <p className="mb-4 text-xs text-slate-500">
              Sem preço fixo na vitrine — receba orçamentos personalizados e negocie via WhatsApp.
            </p>

            <label className="mb-1 block text-xs font-bold text-slate-700">
              Especialidade (61 serviços oficiais)
            </label>
            <select
              value={selectedSpecialtyId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedSpecialtyId(id);
                const found = specialties.find((s) => s.id === id);
                if (found) setService(found.name);
              }}
              className="mb-3 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#0052cc] focus:outline-none"
            >
              <option value="">Selecionar especialidade ou escrever abaixo...</option>
              {Object.entries(groupedSpecialties).map(([catName, items]) => (
                <optgroup key={catName} label={catName}>
                  {items.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <label className="mb-1 block text-xs font-bold text-slate-700">Tipo de Serviço</label>
            <input
              type="text"
              value={service}
              onChange={(e) => setService(e.target.value)}
              placeholder="Ex: Canalizador, Instalar AC, Explicação de Matemática"
              className="mb-3 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0052cc] focus:outline-none"
            />

            <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Tipo de espaço
                </label>
                <select
                  value={spaceType}
                  onChange={(e) => setSpaceType(e.target.value as SpaceType)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium focus:border-[#0052cc] focus:outline-none"
                >
                  {SPACE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Fornecimento de materiais
                </label>
                <select
                  value={materialsProvider}
                  onChange={(e) => setMaterialsProvider(e.target.value as MaterialsProvider)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium focus:border-[#0052cc] focus:outline-none"
                >
                  {MATERIALS_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="mb-1 block text-xs font-bold text-slate-700">
              Descreva o problema ou necessidade
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: A torneira da cozinha está a pingar e preciso trocar o vedante..."
              className="mb-3 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0052cc] focus:outline-none"
            />

            <div className="mb-5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void handleAiDetect()}
                disabled={aiLoading}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0052cc] hover:underline disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{aiLoading ? 'A identificar categoria...' : 'Sugerir categoria por IA'}</span>
              </button>
              {aiNote && <span className="truncate text-xs text-emerald-700">{aiNote}</span>}
            </div>

            <button
              type="button"
              onClick={() => handleGoToStep(2)}
              className="w-full rounded-xl bg-[#0052cc] py-3 font-bold text-white transition hover:bg-[#003e9c]"
            >
              Continuar &rarr;
            </button>
          </div>
        )}

        {/* Passo 2: Localização de Alta Precisão + Calendário Completo */}
        {step === 2 && (
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xl font-extrabold text-slate-900">
                  Onde e quando precisa?
                </h3>
                <p className="text-xs text-slate-500">
                  Use GPS exato ou pesquise o seu bairro e escolha qualquer data no calendário.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDetectGps}
                disabled={gpsLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-[#0052cc] transition hover:bg-blue-100 disabled:opacity-60"
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span>{gpsLoading ? 'A detetar GPS...' : 'Usar GPS Exato'}</span>
              </button>
            </div>

            {gpsMessage && (
              <div className="mb-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>{gpsMessage}</span>
              </div>
            )}

            {/* Pesquisa rápida de Bairro / Distrito */}
            <div className="relative mb-3">
              <div className="flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  type="text"
                  value={locationQuery}
                  onChange={(e) => setLocationQuery(e.target.value)}
                  placeholder="Pesquisar bairro/distrito rápido (ex: Zimpeto, Tchumene, Macuti...)"
                  className="w-full bg-transparent text-xs text-slate-800 placeholder-slate-400 focus:outline-none"
                />
              </div>
              {quickLocationHits.length > 0 && (
                <div className="mt-1 max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                  {quickLocationHits.map((hit) => (
                    <button
                      key={`${hit.province}-${hit.city}-${hit.bairro}`}
                      type="button"
                      onClick={() => {
                        setProvince(hit.province);
                        setCity(hit.city);
                        setBairro(hit.bairro);
                        setLocationQuery('');
                      }}
                      className="flex w-full items-center justify-between border-b border-slate-100 px-3 py-2 text-left text-xs hover:bg-blue-50 last:border-b-0"
                    >
                      <span className="font-bold text-slate-800">{hit.bairro}</span>
                      <span className="text-[11px] text-slate-500">
                        {hit.city} · {hit.province}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="mb-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Província</label>
                <select
                  value={province}
                  onChange={(e) => {
                    const nextP = e.target.value;
                    setProvince(nextP);
                    const node = MOZ_HIERARCHICAL_LOCATIONS.find((l) => l.province === nextP);
                    const firstCity = node?.cities[0];
                    if (firstCity) {
                      setCity(firstCity.city);
                      setBairro(firstCity.neighborhoods[0] ?? 'Centro');
                    }
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium focus:border-[#0052cc] focus:outline-none"
                >
                  {MOZ_HIERARCHICAL_LOCATIONS.map((p) => (
                    <option key={p.province} value={p.province}>
                      {p.province}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Cidade / Distrito
                </label>
                <select
                  value={city}
                  onChange={(e) => {
                    const nextC = e.target.value;
                    setCity(nextC);
                    const cNode = provinceNode?.cities.find((c) => c.city === nextC);
                    if (cNode?.neighborhoods[0]) {
                      setBairro(cNode.neighborhoods[0]);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium focus:border-[#0052cc] focus:outline-none"
                >
                  {(provinceNode?.cities ?? []).map((c) => (
                    <option key={c.city} value={c.city}>
                      {c.city}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="mb-1 block text-xs font-bold text-slate-700">Bairro / Zona</label>
            <div className="mb-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <select
                value={cityNode?.neighborhoods.includes(bairro) ? bairro : '__custom__'}
                onChange={(e) => {
                  if (e.target.value !== '__custom__') {
                    setBairro(e.target.value);
                  }
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium focus:border-[#0052cc] focus:outline-none"
              >
                {(cityNode?.neighborhoods ?? []).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
                <option value="__custom__">Outro bairro (escrever ao lado)</option>
              </select>
              <input
                type="text"
                value={bairro}
                onChange={(e) => setBairro(e.target.value)}
                placeholder="Nome exato do bairro"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs focus:border-[#0052cc] focus:outline-none"
              />
            </div>

            <label className="mb-1 block text-xs font-bold text-slate-700">
              Rua, Avenida, Quarteirão ou Ponto de Referência
            </label>
            <input
              type="text"
              value={addressReference}
              onChange={(e) => setAddressReference(e.target.value)}
              placeholder="Ex: Av. Julius Nyerere nº 840, Q. 12 Casa 5, perto da paragem..."
              className="mb-4 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs focus:border-[#0052cc] focus:outline-none"
            />

            {/* Urgência + Calendário Completo */}
            <div className="mb-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <CalendarDays className="h-3.5 w-3.5 text-[#0052cc]" />
                  <span>Quando precisa? (escolha no calendário ou urgência)</span>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {URGENCIES.map((u) => {
                  const active = !preferredDate && urgency === u;
                  return (
                    <button
                      key={u}
                      type="button"
                      onClick={() => {
                        setUrgency(u);
                        setPreferredDate('');
                      }}
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${
                        active
                          ? 'bg-[#0052cc] text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {u}
                    </button>
                  );
                })}
              </div>

              <FullCalendarPicker
                compact
                label="Calendário completo — escolha o dia exato"
                value={preferredDate}
                minDate={getTodayIso()}
                onChange={(iso) => setPreferredDate(iso)}
                timeSlot={preferredTimeSlot}
                onTimeSlotChange={(slot) => setPreferredTimeSlot(slot)}
              />
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => handleGoToStep(1)}
                className="w-1/3 rounded-xl border border-slate-300 py-3 font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => handleGoToStep(3)}
                className="w-2/3 rounded-xl bg-[#0052cc] py-3 font-bold text-white transition hover:bg-[#003e9c]"
              >
                Continuar &rarr;
              </button>
            </div>
          </div>
        )}

        {/* Passo 3: Identificação + Validação OTP simulado 1234 */}
        {step === 3 && (
          <form onSubmit={handleSubmit}>
            <h3 className="mb-1 text-xl font-extrabold text-slate-900">
              Onde quer receber os orçamentos?
            </h3>
            <p className="mb-4 text-xs text-slate-500">
              O seu número fica oculto e só é partilhado com no máximo 3 profissionais que
              desbloquearem o pedido.
            </p>

            {otpError && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {otpError}
              </div>
            )}

            <label className="mb-1 block text-xs font-bold text-slate-700">Seu Nome</label>
            <input
              type="text"
              required
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Ex: Carlos Sitoe"
              className="mb-3 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0052cc] focus:outline-none"
            />

            <div className="mb-2 flex items-center justify-between">
              <label className="block text-xs font-bold text-slate-700">
                Número de Telemóvel / WhatsApp (+258)
              </label>
              <div className="flex gap-1.5">
                {(['sms', 'whatsapp'] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setOtpChannel(ch)}
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition ${
                      otpChannel === ch
                        ? 'bg-[#0052cc] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {ch === 'sms' ? 'SMS' : 'WhatsApp'}
                  </button>
                ))}
              </div>
            </div>
            <div className="mb-3 flex gap-2">
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ex: 84 123 4567 ou 86 123 4567"
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0052cc] focus:outline-none"
              />
              <button
                type="button"
                disabled={otpSending}
                onClick={() => void handleSendOtp()}
                className="shrink-0 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-[#0052cc] hover:bg-blue-100 disabled:opacity-60"
              >
                {otpSending ? 'A enviar...' : otpSent ? 'Reenviar OTP' : 'Enviar OTP'}
              </button>
            </div>

            {otpSent && (
              <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                  <KeyRound className="h-4 w-4 text-amber-600" />
                  <span>
                    Validação {otpChannel === 'whatsapp' ? 'WhatsApp' : 'SMS'} Anti-Spam
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <input
                    type="text"
                    maxLength={4}
                    inputMode="numeric"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="0000"
                    className="w-28 rounded-lg border border-amber-300 bg-white px-3 py-2 text-center font-mono text-base font-bold tracking-widest text-slate-900 focus:border-[#0052cc] focus:outline-none"
                  />
                  <span className="text-xs text-amber-800">
                    {otpHint || 'Introduza o código de 4 dígitos enviado para o seu número.'}
                  </span>
                </div>
              </div>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => handleGoToStep(2)}
                className="w-1/3 rounded-xl border border-slate-300 py-3 font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Voltar
              </button>
              <button
                type="submit"
                disabled={otpVerifying}
                className="w-2/3 rounded-xl bg-[#0052cc] py-3 font-bold text-white transition hover:bg-[#003e9c] disabled:opacity-60"
              >
                {otpVerifying ? 'A validar...' : 'Finalizar Pedido Grátis'}
              </button>
            </div>
          </form>
        )}

        {/* Sucesso */}
        {step === 4 && (
          <div className="py-4 text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-2xl font-bold text-[#0052cc]">
              ✓
            </div>
            <h3 className="mb-2 text-xl font-extrabold text-slate-900">
              Pedido validado e enviado com sucesso!
            </h3>
            <p className="mb-5 text-sm text-slate-600">
              Até 3 profissionais verificados da sua zona poderão desbloquear o pedido e enviar
              orçamento gratuito pelo WhatsApp.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-xl border border-slate-300 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToEmpresa();
                }}
                className="flex-1 rounded-xl bg-[#0052cc] py-2.5 text-sm font-semibold text-white hover:bg-[#003e9c]"
              >
                Ver como a Empresa recebe &rarr;
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
