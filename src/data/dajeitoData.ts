import type {
  CoinPackage,
  CreditPackage,
  KycProfile,
  LeadItem,
  ServiceCategory,
  SpecialtyItem,
  TafeitoPersistedState,
} from '../types/dajeito.ts';

export interface ProvinceNode {
  province: string;
  cities: {
    city: string;
    neighborhoods: string[];
  }[];
}

export const MOZ_HIERARCHICAL_LOCATIONS: ProvinceNode[] = [
  {
    province: 'Maputo Cidade',
    cities: [
      {
        city: 'KaMpfumo (Centro)',
        neighborhoods: [
          'Polana Cimento A',
          'Polana Cimento B',
          'Sommerschield',
          'Alto Maé',
          'Malhangalene',
          'Baixa',
          'Coop',
          'Central A/B/C',
        ],
      },
      {
        city: 'KaMavota',
        neighborhoods: [
          'Costa do Sol',
          'Triunfo',
          'Laulane',
          'Mahotas',
          'Ferroviário',
          'Albazine',
          '3 de Fevereiro',
          'Hulene A/B',
          'Mavalane',
        ],
      },
      {
        city: 'KaMaxaquene',
        neighborhoods: ['Polana Caniço A', 'Polana Caniço B', 'Maxaquene A/B/C/D', 'Urbanização', 'Mafalala'],
      },
      {
        city: 'KaMubukwana',
        neighborhoods: [
          'Zimpeto',
          'Magoanine A/B/C',
          'Bagamoyo',
          'George Dimitrov (Benfica)',
          'Jardim',
          '25 de Junho',
          'Inhagóia',
          'Malhazine',
        ],
      },
      {
        city: 'Nlhamankulu',
        neighborhoods: ['Aeroporto A/B', 'Xipamanine', 'Chamanculo', 'Munhuana', 'Minkadjuine', 'Unidade 7'],
      },
      {
        city: 'KaTembe & KaNyaka',
        neighborhoods: ['Guachene', 'Chali', 'Incassane', 'Inguide', 'Ilha da Inhaca'],
      },
    ],
  },
  {
    province: 'Maputo Província',
    cities: [
      {
        city: 'Matola',
        neighborhoods: [
          'Matola A',
          'Matola C',
          'Matola D / F',
          'Liberdade',
          'Fomento',
          'Machava Sede',
          'Machava Socimol',
          'Tchumene 1 & 2',
          'Matola Rio',
          'Infulene',
          'Patrice Lumumba',
          'Nkobe',
          'Khongolote',
          'Intaka',
          'Muhalaze',
        ],
      },
      {
        city: 'Boane',
        neighborhoods: ['Vila de Boane', 'Belo Horizonte', 'Beluluane', 'Matola Rio (Boane)', 'Mazambanine'],
      },
      {
        city: 'Marracuene',
        neighborhoods: ['Vila de Marracuene', 'Ricatla', 'Macaneta', 'Mateque', 'Guava', 'Gwachene'],
      },
      {
        city: 'Manhiça & Moamba & Namaacha',
        neighborhoods: ['Vila da Manhiça', 'Xinavane', 'Vila da Moamba', 'Ressano Garcia', 'Vila de Namaacha'],
      },
    ],
  },
  {
    province: 'Sofala',
    cities: [
      {
        city: 'Beira',
        neighborhoods: ['Ponta Gêa', 'Macuti', 'Chaimite', 'Matacuane', 'Esturro', 'Munhava', 'Manga', 'Inhamízua', 'Maquinino'],
      },
      {
        city: 'Dondo & Nhamatanda',
        neighborhoods: ['Centro Urbano (Dondo)', 'Mafarinha', 'Conselho Municipal', 'Vila de Nhamatanda', 'Gorongosa Sede'],
      },
    ],
  },
  {
    province: 'Nampula',
    cities: [
      {
        city: 'Nampula Cidade',
        neighborhoods: ['Central', 'Muahivire', 'Napipine', 'Namicopo', 'Marrere', 'Muhala Expansão', 'Natikiri'],
      },
      {
        city: 'Nacala Porto & Ilha & Angoche',
        neighborhoods: ['Cidade Alta', 'Cidade Baixa', 'Maiaia', 'Mocone', 'Ilha de Moçambique', 'Angoche Sede', 'Monapo'],
      },
    ],
  },
  {
    province: 'Inhambane',
    cities: [
      {
        city: 'Inhambane Cidade',
        neighborhoods: ['Balane', 'Liberdade', 'Tofo', 'Barra', 'Muelé', 'Chalambe'],
      },
      {
        city: 'Maxixe & Vilankulo',
        neighborhoods: ['Chambone', 'Rumbana', 'Eduardo Mondlane', 'Vilankulo Central', 'Bazaruto / Ponta', 'Massinga'],
      },
    ],
  },
  {
    province: 'Gaza',
    cities: [
      {
        city: 'Xai-Xai',
        neighborhoods: ['Cidade Baixa', 'Cidade Alta', 'Praia do Xai-Xai', 'Patrice Lumumba', 'Inhamissa'],
      },
      {
        city: 'Chókwè & Bilene & Chibuto',
        neighborhoods: ['1.º Bairro', '3.º Bairro', '4.º Bairro', 'Praia do Bilene', 'Macia', 'Chibuto Sede'],
      },
    ],
  },
  {
    province: 'Manica',
    cities: [
      {
        city: 'Chimoio',
        neighborhoods: ['Centro', 'Soalpo', 'Trangapasso', '7 de Abril', 'Hérois Moçambicanos', 'Tambara'],
      },
      {
        city: 'Gondola & Manica',
        neighborhoods: ['Gondola Sede', 'Vila de Manica', 'Vanduzi', 'Catandica'],
      },
    ],
  },
  {
    province: 'Tete',
    cities: [
      {
        city: 'Tete Cidade',
        neighborhoods: ['Filipe Samuel Magaia', 'Chingodzi', 'Matundo', 'Mpáduè', 'Josina Machel', 'Samora Machel'],
      },
      {
        city: 'Moatize & Cahora Bassa',
        neighborhoods: ['Vila de Moatize', '25 de Setembro', 'Chitima / Songo', 'Ulongué'],
      },
    ],
  },
  {
    province: 'Zambézia',
    cities: [
      {
        city: 'Quelimane',
        neighborhoods: ['Torrone', 'Chuabo Dembe', 'Iciduá', 'Sangareira', 'Sagrada Família', 'Coalane'],
      },
      {
        city: 'Mocuba & Gurué',
        neighborhoods: ['Mocuba Centro', 'Samora Machel', 'Gurué Sede', 'Alto Molócuè', 'Milange'],
      },
    ],
  },
  {
    province: 'Cabo Delgado',
    cities: [
      {
        city: 'Pemba',
        neighborhoods: ['Cimento', 'Wimbe', 'Cariacó', 'Natite', 'Ingonane', 'Paquitequete'],
      },
      {
        city: 'Montepuez & Chiúre',
        neighborhoods: ['Montepuez Centro', 'Nacaca', 'Chiúre Sede', 'Mocímboa da Praia'],
      },
    ],
  },
  {
    province: 'Niassa',
    cities: [
      {
        city: 'Lichinga',
        neighborhoods: ['Cimento', 'Sanjala', 'Noma', 'Chiuaula', 'Lione'],
      },
      {
        city: 'Cuamba & Mandimba',
        neighborhoods: ['Cuamba Centro', 'Adine', 'Mandimba Sede'],
      },
    ],
  },
];

export const MOZ_CITIES: string[] = [
  'Maputo Cidade',
  'Matola',
  'Boane',
  'Marracuene',
  'Beira',
  'Nampula',
  'Nacala Porto',
  'Chimoio',
  'Tete',
  'Quelimane',
  'Pemba',
  'Xai-Xai',
  'Inhambane',
  'Maxixe',
  'Vilankulo',
  'Lichinga',
  'Cuamba',
];

export const QUICK_SUGGESTIONS: { label: string; prefill: string }[] = [
  { label: 'Canalizador', prefill: 'Canalizador' },
  { label: 'Eletricista', prefill: 'Eletricista' },
  { label: 'Limpeza', prefill: 'Limpeza Geral Residencial' },
  { label: 'Ar Condicionado', prefill: 'Instalação de Ar Condicionado' },
  { label: 'Explicações', prefill: 'Explicações Escolares' },
];

export const TEMPLATE_CATEGORY_CARDS: {
  id: string;
  emoji: string;
  label: string;
  prefill: string;
}[] = [
  { id: 'reparos', emoji: '🔧', label: 'Reformas e Reparos', prefill: 'Pedreiro e Alvenaria' },
  { id: 'assistencia', emoji: '📱', label: 'Assistência Técnica', prefill: 'Limpeza e Manutenção de AC' },
  { id: 'domesticos', emoji: '🧹', label: 'Serviços Domésticos', prefill: 'Limpeza Geral Residencial' },
  { id: 'aulas', emoji: '📚', label: 'Aulas e Explicações', prefill: 'Explicações Escolares' },
  { id: 'eventos', emoji: '📸', label: 'Eventos e Festas', prefill: 'Fotografia e Filmagem' },
  { id: 'tecnologia', emoji: '💻', label: 'Design e Tecnologia', prefill: 'Redes Wi-Fi e Internet' },
  { id: 'mudancas', emoji: '🚚', label: 'Mudanças e Fretes', prefill: 'Mudanças Residenciais (Camião/Txopela)' },
  { id: 'auto', emoji: '🚗', label: 'Serviços Auto', prefill: 'Mecânico ao Domicílio' },
];

export interface MegaCategoryGroup {
  title: string;
  items: { label: string; prefill: string }[];
}

export interface MegaCategoryItem {
  id: string;
  emoji: string;
  label: string;
  prefill: string;
  groups: MegaCategoryGroup[];
}

export const MEGA_CATEGORIES: MegaCategoryItem[] = [
  {
    id: 'assistencia',
    emoji: '⚙️',
    label: 'Assistência Técnica',
    prefill: 'Limpeza e Manutenção de AC',
    groups: [
      {
        title: 'Climatização',
        items: [
          { label: 'Instalação de Ar Condicionado', prefill: 'Instalação de Ar Condicionado' },
          { label: 'Limpeza e Manutenção de AC', prefill: 'Limpeza e Manutenção de AC' },
        ],
      },
      {
        title: 'Eletrodomésticos',
        items: [
          { label: 'Reparação de Geleiras e Arcas', prefill: 'Reparação de Geleiras e Arcas' },
          { label: 'Reparação de Máquinas de Lavar', prefill: 'Reparação de Máquinas de Lavar' },
          { label: 'Reparação de Fogões e Fornos', prefill: 'Reparação de Fogões e Fornos' },
        ],
      },
      {
        title: 'Eletrónica',
        items: [
          { label: 'Reparação de Computadores', prefill: 'Reparação de Computadores/Portáteis' },
          { label: 'Montagem de TV e Antenas', prefill: 'Montagem de TV e Antenas' },
        ],
      },
    ],
  },
  {
    id: 'aulas',
    emoji: '📚',
    label: 'Aulas e Explicações',
    prefill: 'Explicações Escolares',
    groups: [
      {
        title: 'Escolar & Universitário',
        items: [
          { label: 'Explicações Escolares', prefill: 'Explicações Escolares' },
          { label: 'Preparação Exames UEM / UP', prefill: 'Explicações Escolares' },
        ],
      },
      {
        title: 'Idiomas & Competências',
        items: [
          { label: 'Aulas de Inglês e Português', prefill: 'Explicações Escolares' },
          { label: 'Informática Prática', prefill: 'Reparação de Computadores/Portáteis' },
        ],
      },
    ],
  },
  {
    id: 'auto',
    emoji: '🚗',
    label: 'Serviços Auto',
    prefill: 'Mecânico ao Domicílio',
    groups: [
      {
        title: 'Mecânica & Elétrica',
        items: [
          { label: 'Mecânico ao Domicílio', prefill: 'Mecânico ao Domicílio' },
          { label: 'Eletricista Automóvel', prefill: 'Eletricista Automóvel' },
        ],
      },
      {
        title: 'Estética & Socorro',
        items: [
          { label: 'Lavagem Automóvel ao Domicílio', prefill: 'Lavagem Automóvel ao Domicílio' },
          { label: 'Reboque / Socorro Rodoviário', prefill: 'Reboque / Socorro Rodoviário' },
        ],
      },
    ],
  },
  {
    id: 'reformas',
    emoji: '🔨',
    label: 'Reformas e Reparos',
    prefill: 'Pedreiro e Alvenaria',
    groups: [
      {
        title: 'Obras & Acabamentos',
        items: [
          { label: 'Pedreiro e Alvenaria', prefill: 'Pedreiro e Alvenaria' },
          { label: 'Pintura Residencial e Comercial', prefill: 'Pintura Residencial e Comercial' },
          { label: 'Assentamento de Azulejos', prefill: 'Assentamento de Azulejos e Tijoleira' },
          { label: 'Gesso, Pladur e Tetos Falsos', prefill: 'Gesso, Pladur e Tetos Falsos' },
        ],
      },
      {
        title: 'Especialidades',
        items: [
          { label: 'Impermeabilização e Lajes', prefill: 'Impermeabilização e Lajes' },
          { label: 'Serralharia (Portões e Grades)', prefill: 'Serralharia (Portões e Grades)' },
          { label: 'Carpintaria de Telhados', prefill: 'Carpintaria de Telhados' },
          { label: 'Remodelação Completa', prefill: 'Remodelação Completa' },
        ],
      },
    ],
  },
  {
    id: 'canalizacao',
    emoji: '🔧',
    label: 'Canalização',
    prefill: 'Reparação de Fugas e Torneiras',
    groups: [
      {
        title: 'Reparações Rápidas',
        items: [
          { label: 'Reparação de Fugas e Torneiras', prefill: 'Reparação de Fugas e Torneiras' },
          { label: 'Desentupimento de Esgotos', prefill: 'Desentupimento de Esgotos' },
          { label: 'Termoacumuladores', prefill: 'Instalação/Reparação de Termoacumuladores' },
        ],
      },
      {
        title: 'Redes & Bombas',
        items: [
          { label: 'Instalação de Canalização Nova', prefill: 'Instalação de Canalização Nova' },
          { label: 'Bombas de Água e Furos', prefill: 'Bombas de Água e Furos' },
          { label: 'Limpeza de Fossas Sépticas', prefill: 'Limpeza de Fossas Sépticas' },
        ],
      },
    ],
  },
  {
    id: 'eletricidade',
    emoji: '⚡',
    label: 'Eletricidade & Solar',
    prefill: 'Instalações Elétricas Residenciais',
    groups: [
      {
        title: 'Instalações Elétricas',
        items: [
          { label: 'Instalações Elétricas Residenciais', prefill: 'Instalações Elétricas Residenciais' },
          { label: 'Reparação de Curtos e Quadros', prefill: 'Reparação de Curtos e Quadros' },
          { label: 'Iluminação Decorativa e LED', prefill: 'Iluminação Decorativa e LED' },
        ],
      },
      {
        title: 'Energia & Segurança',
        items: [
          { label: 'Painéis Solares e Inversores', prefill: 'Instalação de Painéis Solares e Inversores' },
          { label: 'Instalação de Geradores', prefill: 'Instalação de Geradores' },
          { label: 'Montagem de Cerca Elétrica', prefill: 'Montagem de Cerca Elétrica' },
        ],
      },
    ],
  },
  {
    id: 'tecnologia',
    emoji: '💻',
    label: 'Design e Tecnologia',
    prefill: 'Redes Wi-Fi e Internet',
    groups: [
      {
        title: 'Segurança Eletrónica',
        items: [
          { label: 'Câmaras de Vigilância (CCTV)', prefill: 'Câmaras de Vigilância (CCTV)' },
          { label: 'Alarmes e Controlo de Acessos', prefill: 'Alarmes e Controlo de Acessos' },
          { label: 'Automação de Portões', prefill: 'Automação de Portões' },
        ],
      },
      {
        title: 'Conectividade & TI',
        items: [
          { label: 'Redes Wi-Fi e Internet', prefill: 'Redes Wi-Fi e Internet' },
          { label: 'Reparação de Computadores/Portáteis', prefill: 'Reparação de Computadores/Portáteis' },
        ],
      },
    ],
  },
  {
    id: 'eventos',
    emoji: '📸',
    label: 'Eventos e Festas',
    prefill: 'Fotografia e Filmagem',
    groups: [
      {
        title: 'Produção & Imagem',
        items: [
          { label: 'Fotografia e Filmagem', prefill: 'Fotografia e Filmagem' },
          { label: 'Decoração de Festas', prefill: 'Decoração de Festas' },
        ],
      },
      {
        title: 'Gastronomia',
        items: [
          { label: 'Catering e Pastelaria', prefill: 'Catering e Pastelaria para Eventos' },
        ],
      },
    ],
  },
  {
    id: 'mudancas',
    emoji: '🚚',
    label: 'Mudanças e Móveis',
    prefill: 'Mudanças Residenciais (Camião/Txopela)',
    groups: [
      {
        title: 'Transporte',
        items: [
          { label: 'Mudanças Residenciais (Camião/Txopela)', prefill: 'Mudanças Residenciais (Camião/Txopela)' },
          { label: 'Transporte de Carga e Mercadorias', prefill: 'Transporte de Carga e Mercadorias' },
        ],
      },
      {
        title: 'Madeira & Chaves',
        items: [
          { label: 'Montagem de Móveis', prefill: 'Montagem de Móveis' },
          { label: 'Carpinteiro / Marceneiro', prefill: 'Carpinteiro / Marceneiro' },
          { label: 'Cozinhas Planeadas', prefill: 'Cozinhas Planeadas' },
          { label: 'Chaveiro / Abertura de Portas', prefill: 'Chaveiro / Abertura de Portas' },
        ],
      },
    ],
  },
  {
    id: 'domesticos',
    emoji: '🏠',
    label: 'Serviços Domésticos',
    prefill: 'Limpeza Geral Residencial',
    groups: [
      {
        title: 'Para a Casa',
        items: [
          { label: 'Diarista / Limpeza Geral', prefill: 'Limpeza Geral Residencial' },
          { label: 'Limpeza Pós-Obra', prefill: 'Limpeza Pós-Obra' },
          { label: 'Limpeza de Escritórios', prefill: 'Limpeza de Escritórios' },
          { label: 'Higienização de Sofás/Colchões', prefill: 'Higienização de Sofás/Colchões' },
          { label: 'Lavandaria e Engomadoria', prefill: 'Lavandaria e Engomadoria' },
          { label: 'Limpeza de Tanques de Água', prefill: 'Limpeza de Tanques de Água' },
        ],
      },
      {
        title: 'Para a Família',
        items: [
          { label: 'Babysitter / Ama', prefill: 'Babysitter / Ama' },
          { label: 'Empregada Doméstica', prefill: 'Empregada Doméstica' },
          { label: 'Cuidador de Idosos', prefill: 'Cuidador de Idosos' },
          { label: 'Limpeza de Vidros e Fachadas', prefill: 'Limpeza de Vidros e Fachadas' },
        ],
      },
      {
        title: 'Jardim & Exterior',
        items: [
          { label: 'Corte de Relva e Jardinagem', prefill: 'Corte de Relva e Jardinagem' },
          { label: 'Manutenção de Piscinas', prefill: 'Manutenção de Piscinas' },
          { label: 'Poda de Árvores', prefill: 'Poda de Árvores' },
          { label: 'Fumigação e Controlo de Pragas', prefill: 'Fumigação e Controlo de Pragas' },
        ],
      },
    ],
  },
];

export const AVERAGE_PRICES = [
  {
    badge: 'Casa & Reparos',
    tag: 'Orçamento direto',
    rating: '4.9',
    title: 'Eletricista / Canalizador',
    desc: 'Visita técnica, tomadas, fugas de água, disjuntores e torneiras.',
    range: 'Orçamento grátis via WhatsApp',
    prefill: 'Reparação de Fugas e Torneiras',
  },
  {
    badge: 'Climatização',
    tag: 'Orçamento direto',
    rating: '4.8',
    title: 'Limpeza e Gás de AC',
    desc: 'Higienização preventiva, recarga de gás e reparação de split.',
    range: 'Orçamento grátis via WhatsApp',
    prefill: 'Limpeza e Manutenção de AC',
  },
  {
    badge: 'Domésticos',
    tag: 'Orçamento direto',
    rating: '4.9',
    title: 'Limpeza Residencial',
    desc: 'Limpeza diária ou pós-obra de casas, apartamentos e escritórios.',
    range: 'Orçamento grátis via WhatsApp',
    prefill: 'Limpeza Geral Residencial',
  },
  {
    badge: 'Educação',
    tag: 'Orçamento direto',
    rating: '5.0',
    title: 'Explicações / Inglês',
    desc: 'Matemática, Física, Português, Inglês ao domicílio ou online.',
    range: 'Orçamento grátis via WhatsApp',
    prefill: 'Explicações Escolares',
  },
];

export interface ClientRecommendation {
  id: string;
  quote: string;
  serviceLabel: string;
  clientName: string;
  detailLine: string;
}

export const CLIENT_RECOMMENDATIONS: ClientRecommendation[] = [
  {
    id: 'rec-1',
    quote:
      'Fui muito bem atendida, o profissional foi muito educado e fez um trabalho de qualidade. Valeu a pena, orçamento grátis e não é careiro.',
    serviceLabel: 'Serviço de Pedreiro',
    clientName: 'Ana Paula',
    detailLine: 'Contratou um Pedreiro em Maputo Cidade',
  },
  {
    id: 'rec-2',
    quote:
      'Os profissionais são pessoas dedicadas com seus serviços. Tudo o que é pedido é feito da maneira como foi pedido. Aprovado!',
    serviceLabel: 'Serviço de Assistência',
    clientName: 'Bruno Freitas',
    detailLine: 'Contratou uma Assistência na Beira, Sofala',
  },
  {
    id: 'rec-3',
    quote:
      'Uma excelente profissional, pontual e acima de tudo confiável. Foi bastante educada e atenciosa com o trabalho, recomendo.',
    serviceLabel: 'Serviço de Diarista',
    clientName: 'Renata Figueiredo',
    detailLine: 'Contratou uma Diarista em Nampula',
  },
];

export const COIN_PACKAGES: CoinPackage[] = [
  {
    id: 'coin-50',
    label: 'Pacote Inicial',
    coins: 50,
    priceMzn: 250,
    description: '5,00 MT por moeda. Ideal para testar e desbloquear os primeiros pedidos.',
  },
  {
    id: 'coin-120',
    label: 'Pacote Profissional',
    coins: 120,
    priceMzn: 500,
    description: '4,16 MT por moeda. Melhor equilíbrio para equipas ativas.',
    popular: true,
  },
  {
    id: 'coin-300',
    label: 'Pacote Empresa',
    coins: 300,
    priceMzn: 1000,
    description: '3,33 MT por moeda. Máximo volume de orçamentos na sua província.',
  },
];

export const CREDIT_PACKAGES: CreditPackage[] = [
  {
    id: 'pkg-150',
    label: 'Pacote Inicial',
    amountMzn: 250,
    bonusMzn: 0,
    description: '50 Moedas na carteira. Dá acesso a 4 a 8 contactos de clientes.',
  },
  {
    id: 'pkg-400',
    label: 'Pacote Profissional',
    amountMzn: 500,
    bonusMzn: 0,
    description: '120 Moedas na carteira. Até 15 pedidos desbloqueados.',
    popular: true,
  },
  {
    id: 'pkg-900',
    label: 'Pacote Empresa',
    amountMzn: 1000,
    bonusMzn: 0,
    description: '300 Moedas na carteira. Máxima visibilidade na cidade.',
  },
];

// 10 Categorias & 61 Especialidades Oficiais
export const ALL_61_SPECIALTIES: SpecialtyItem[] = [
  // 1. Limpeza & Domésticos (8)
  { id: 'sp-1-1', categoryName: 'Limpeza & Domésticos', name: 'Limpeza Geral Residencial', unlockCostCoins: 8 },
  { id: 'sp-1-2', categoryName: 'Limpeza & Domésticos', name: 'Limpeza Pós-Obra', unlockCostCoins: 12 },
  { id: 'sp-1-3', categoryName: 'Limpeza & Domésticos', name: 'Limpeza de Escritórios', unlockCostCoins: 10 },
  { id: 'sp-1-4', categoryName: 'Limpeza & Domésticos', name: 'Higienização de Sofás/Colchões', unlockCostCoins: 9 },
  { id: 'sp-1-5', categoryName: 'Limpeza & Domésticos', name: 'Limpeza de Vidros e Fachadas', unlockCostCoins: 11 },
  { id: 'sp-1-6', categoryName: 'Limpeza & Domésticos', name: 'Lavandaria e Engomadoria', unlockCostCoins: 6 },
  { id: 'sp-1-7', categoryName: 'Limpeza & Domésticos', name: 'Empregada Doméstica', unlockCostCoins: 7 },
  { id: 'sp-1-8', categoryName: 'Limpeza & Domésticos', name: 'Limpeza de Tanques de Água', unlockCostCoins: 10 },

  // 2. Canalização & Hidráulica (6)
  { id: 'sp-2-1', categoryName: 'Canalização & Hidráulica', name: 'Reparação de Fugas e Torneiras', unlockCostCoins: 7 },
  { id: 'sp-2-2', categoryName: 'Canalização & Hidráulica', name: 'Desentupimento de Esgotos', unlockCostCoins: 9 },
  { id: 'sp-2-3', categoryName: 'Canalização & Hidráulica', name: 'Instalação de Canalização Nova', unlockCostCoins: 13 },
  { id: 'sp-2-4', categoryName: 'Canalização & Hidráulica', name: 'Instalação/Reparação de Termoacumuladores', unlockCostCoins: 10 },
  { id: 'sp-2-5', categoryName: 'Canalização & Hidráulica', name: 'Bombas de Água e Furos', unlockCostCoins: 14 },
  { id: 'sp-2-6', categoryName: 'Canalização & Hidráulica', name: 'Limpeza de Fossas Sépticas', unlockCostCoins: 12 },

  // 3. Eletricidade & Energia (6)
  { id: 'sp-3-1', categoryName: 'Eletricidade & Energia', name: 'Instalações Elétricas Residenciais', unlockCostCoins: 10 },
  { id: 'sp-3-2', categoryName: 'Eletricidade & Energia', name: 'Reparação de Curtos e Quadros', unlockCostCoins: 9 },
  { id: 'sp-3-3', categoryName: 'Eletricidade & Energia', name: 'Instalação de Painéis Solares e Inversores', unlockCostCoins: 15 },
  { id: 'sp-3-4', categoryName: 'Eletricidade & Energia', name: 'Instalação de Geradores', unlockCostCoins: 14 },
  { id: 'sp-3-5', categoryName: 'Eletricidade & Energia', name: 'Iluminação Decorativa e LED', unlockCostCoins: 8 },
  { id: 'sp-3-6', categoryName: 'Eletricidade & Energia', name: 'Montagem de Cerca Elétrica', unlockCostCoins: 13 },

  // 4. Climatização & Eletro (5)
  { id: 'sp-4-1', categoryName: 'Climatização & Eletro', name: 'Instalação de Ar Condicionado', unlockCostCoins: 12 },
  { id: 'sp-4-2', categoryName: 'Climatização & Eletro', name: 'Limpeza e Manutenção de AC', unlockCostCoins: 8 },
  { id: 'sp-4-3', categoryName: 'Climatização & Eletro', name: 'Reparação de Geleiras e Arcas', unlockCostCoins: 9 },
  { id: 'sp-4-4', categoryName: 'Climatização & Eletro', name: 'Reparação de Máquinas de Lavar', unlockCostCoins: 9 },
  { id: 'sp-4-5', categoryName: 'Climatização & Eletro', name: 'Reparação de Fogões e Fornos', unlockCostCoins: 8 },

  // 5. Construção & Pintura (8)
  { id: 'sp-5-1', categoryName: 'Construção & Pintura', name: 'Pedreiro e Alvenaria', unlockCostCoins: 11 },
  { id: 'sp-5-2', categoryName: 'Construção & Pintura', name: 'Pintura Residencial e Comercial', unlockCostCoins: 10 },
  { id: 'sp-5-3', categoryName: 'Construção & Pintura', name: 'Assentamento de Azulejos e Tijoleira', unlockCostCoins: 12 },
  { id: 'sp-5-4', categoryName: 'Construção & Pintura', name: 'Gesso, Pladur e Tetos Falsos', unlockCostCoins: 12 },
  { id: 'sp-5-5', categoryName: 'Construção & Pintura', name: 'Impermeabilização e Lajes', unlockCostCoins: 14 },
  { id: 'sp-5-6', categoryName: 'Construção & Pintura', name: 'Serralharia (Portões e Grades)', unlockCostCoins: 13 },
  { id: 'sp-5-7', categoryName: 'Construção & Pintura', name: 'Carpintaria de Telhados', unlockCostCoins: 13 },
  { id: 'sp-5-8', categoryName: 'Construção & Pintura', name: 'Remodelação Completa', unlockCostCoins: 15 },

  // 6. Madeira, Móveis & Chaves (5)
  { id: 'sp-6-1', categoryName: 'Madeira, Móveis & Chaves', name: 'Montagem de Móveis', unlockCostCoins: 6 },
  { id: 'sp-6-2', categoryName: 'Madeira, Móveis & Chaves', name: 'Carpinteiro / Marceneiro', unlockCostCoins: 11 },
  { id: 'sp-6-3', categoryName: 'Madeira, Móveis & Chaves', name: 'Cozinhas Planeadas', unlockCostCoins: 15 },
  { id: 'sp-6-4', categoryName: 'Madeira, Móveis & Chaves', name: 'Restauro de Móveis', unlockCostCoins: 9 },
  { id: 'sp-6-5', categoryName: 'Madeira, Móveis & Chaves', name: 'Chaveiro / Abertura de Portas', unlockCostCoins: 8 },

  // 7. Jardinagem & Exterior (5)
  { id: 'sp-7-1', categoryName: 'Jardinagem & Exterior', name: 'Corte de Relva e Jardinagem', unlockCostCoins: 6 },
  { id: 'sp-7-2', categoryName: 'Jardinagem & Exterior', name: 'Poda de Árvores', unlockCostCoins: 9 },
  { id: 'sp-7-3', categoryName: 'Jardinagem & Exterior', name: 'Manutenção de Piscinas', unlockCostCoins: 10 },
  { id: 'sp-7-4', categoryName: 'Jardinagem & Exterior', name: 'Sistemas de Rega', unlockCostCoins: 11 },
  { id: 'sp-7-5', categoryName: 'Jardinagem & Exterior', name: 'Fumigação e Controlo de Pragas', unlockCostCoins: 10 },

  // 8. Tecnologia & Segurança (6)
  { id: 'sp-8-1', categoryName: 'Tecnologia & Segurança', name: 'Câmaras de Vigilância (CCTV)', unlockCostCoins: 13 },
  { id: 'sp-8-2', categoryName: 'Tecnologia & Segurança', name: 'Alarmes e Controlo de Acessos', unlockCostCoins: 12 },
  { id: 'sp-8-3', categoryName: 'Tecnologia & Segurança', name: 'Automação de Portões', unlockCostCoins: 12 },
  { id: 'sp-8-4', categoryName: 'Tecnologia & Segurança', name: 'Redes Wi-Fi e Internet', unlockCostCoins: 8 },
  { id: 'sp-8-5', categoryName: 'Tecnologia & Segurança', name: 'Reparação de Computadores/Portáteis', unlockCostCoins: 7 },
  { id: 'sp-8-6', categoryName: 'Tecnologia & Segurança', name: 'Montagem de TV e Antenas', unlockCostCoins: 6 },

  // 9. Mudanças & Automóvel (6)
  { id: 'sp-9-1', categoryName: 'Mudanças & Automóvel', name: 'Mudanças Residenciais (Camião/Txopela)', unlockCostCoins: 11 },
  { id: 'sp-9-2', categoryName: 'Mudanças & Automóvel', name: 'Transporte de Carga e Mercadorias', unlockCostCoins: 12 },
  { id: 'sp-9-3', categoryName: 'Mudanças & Automóvel', name: 'Mecânico ao Domicílio', unlockCostCoins: 10 },
  { id: 'sp-9-4', categoryName: 'Mudanças & Automóvel', name: 'Eletricista Automóvel', unlockCostCoins: 10 },
  { id: 'sp-9-5', categoryName: 'Mudanças & Automóvel', name: 'Lavagem Automóvel ao Domicílio', unlockCostCoins: 5 },
  { id: 'sp-9-6', categoryName: 'Mudanças & Automóvel', name: 'Reboque / Socorro Rodoviário', unlockCostCoins: 12 },

  // 10. Cuidados, Aulas & Eventos (6)
  { id: 'sp-10-1', categoryName: 'Cuidados, Aulas & Eventos', name: 'Babysitter / Ama', unlockCostCoins: 7 },
  { id: 'sp-10-2', categoryName: 'Cuidados, Aulas & Eventos', name: 'Cuidador de Idosos', unlockCostCoins: 9 },
  { id: 'sp-10-3', categoryName: 'Cuidados, Aulas & Eventos', name: 'Explicações Escolares', unlockCostCoins: 5 },
  { id: 'sp-10-4', categoryName: 'Cuidados, Aulas & Eventos', name: 'Fotografia e Filmagem', unlockCostCoins: 11 },
  { id: 'sp-10-5', categoryName: 'Cuidados, Aulas & Eventos', name: 'Catering e Pastelaria para Eventos', unlockCostCoins: 13 },
  { id: 'sp-10-6', categoryName: 'Cuidados, Aulas & Eventos', name: 'Decoração de Festas', unlockCostCoins: 11 },
];

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  { id: 'canalizacao', name: 'Canalizador Urgente', groupName: 'Reformas e Reparos', shortDesc: 'Fugas de água, torneiras, sifões, bombas e esgotos.', icon: '🔧' },
  { id: 'eletricidade', name: 'Eletricista', groupName: 'Reformas e Reparos', shortDesc: 'Quadros elétricos, disjuntores, tomadas e curto-circuitos.', icon: '⚡' },
  { id: 'ar-condicionado', name: 'Manutenção de AC', groupName: 'Assistência Técnica', shortDesc: 'Instalação, limpeza química e recarga de gás R410A/R32.', icon: '❄️' },
  { id: 'limpeza-geral', name: 'Limpeza Residencial', groupName: 'Serviços Domésticos', shortDesc: 'Limpeza diária, semanal ou pós-obra de casas e escritórios.', icon: '🧹' },
  { id: 'pintura', name: 'Pintor & Acabamentos', groupName: 'Reformas e Reparos', shortDesc: 'Pintura interior, fachadas, impermeabilização e gesso.', icon: '🎨' },
  { id: 'montagem-moveis', name: 'Montagem de Móveis', groupName: 'Reformas e Reparos', shortDesc: 'Guarda-fatos, cozinhas, suportes de TV e carpintaria.', icon: '🪑' },
  { id: 'explicacoes', name: 'Explicações & Inglês', groupName: 'Aulas e Explicações', shortDesc: 'Matemática, Física, Português, Inglês e preparação exames.', icon: '📚' },
  { id: 'mudancas', name: 'Mudanças e Fretes', groupName: 'Mudanças e Fretes', shortDesc: 'Transporte de mobília, carga ligeira e mudanças residenciais.', icon: '🚚' },
  { id: 'cctv-redes', name: 'CCTV, Redes Wi-Fi & TI', groupName: 'Design e Tecnologia', shortDesc: 'Câmaras de vigilância, routers, portões automáticos e PCs.', icon: '💻' },
  { id: 'mecanica-auto', name: 'Mecânica & Eletricista Auto', groupName: 'Serviços Auto', shortDesc: 'Diagnóstico automóvel ao domicílio, baterias e lavagem.', icon: '🚗' },
  { id: 'eventos-catering', name: 'Eventos, Foto & Catering', groupName: 'Eventos e Festas', shortDesc: 'Fotografia, decoração de festas e pastelaria para eventos.', icon: '📸' },
  { id: 'energia-solar', name: 'Painéis Solares & Inversores', groupName: 'Reformas e Reparos', shortDesc: 'Sistemas híbridos solares, baterias e geradores.', icon: '☀️' },
];

function makeSampleBiSvg(name: string, biCode: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="280" viewBox="0 0 460 280"><rect width="460" height="280" rx="14" fill="#f8fafc" stroke="#0052cc" stroke-width="2"/><rect width="460" height="48" rx="12" fill="#0052cc"/><text x="20" y="30" font-family="Arial,sans-serif" font-size="14" font-weight="700" fill="#ffffff">REPÚBLICA DE MOÇAMBIQUE · BILHETE DE IDENTIDADE</text><rect x="20" y="68" width="90" height="112" rx="8" fill="#cbd5e1"/><text x="128" y="96" font-family="Arial,sans-serif" font-size="12" font-weight="700" fill="#64748b">TITULAR</text><text x="128" y="118" font-family="Arial,sans-serif" font-size="17" font-weight="700" fill="#0f172a">${name}</text><text x="128" y="150" font-family="Arial,sans-serif" font-size="12" font-weight="700" fill="#64748b">NÚMERO BI</text><text x="128" y="172" font-family="monospace" font-size="16" font-weight="700" fill="#0052cc">${biCode}</text><rect x="20" y="216" width="420" height="36" rx="8" fill="#dbeafe"/><text x="34" y="239" font-family="Arial,sans-serif" font-size="12" font-weight="700" fill="#003e9c">DOCUMENTO KYC ANEXADO PARA VALIDAÇÃO</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const INITIAL_KYC_PROFILES: KycProfile[] = [
  {
    id: 'kyc-empresa-principal',
    name: 'TáFeito Serviços Moçambique, Lda',
    phone: '+258 879251295 / 852251295',
    specialtySummary: 'Eletricidade, Canalização, Climatização & Limpeza',
    province: 'Maputo Cidade',
    idDocumentUrl: makeSampleBiSvg('TáFeito Serviços Lda', '110104598231B'),
    idDocumentType: 'BI',
    idDocumentNumber: '110104598231B',
    status: 'Verificado',
    ratingAvg: 0,
    reviewsCount: 0,
    isPrimaryAccount: true,
  },
  {
    id: 'kyc-pro-bento',
    name: 'Bento Macamo · Construção & Pintura',
    phone: '+258 86 710 3321',
    specialtySummary: 'Pedreiro, Pintura & Tijoleira',
    province: 'Maputo Província (Matola)',
    idDocumentUrl: makeSampleBiSvg('Bento Macamo', '110500443198J'),
    idDocumentType: 'BI',
    idDocumentNumber: '110500443198J',
    status: 'Pendente',
    ratingAvg: 0,
    reviewsCount: 0,
  },
];

export const INITIAL_LEADS: LeadItem[] = [
  {
    id: 'lead-1',
    service: 'Limpeza e Manutenção de AC',
    specialtyId: 'sp-4-2',
    description: 'Preciso de limpeza e recarga de gás para 2 aparelhos split 12.000 BTUs.',
    province: 'Maputo Cidade',
    city: 'KaMpfumo (Centro)',
    bairro: 'Sommerschield',
    spaceType: 'Apartamento',
    materialsProvider: 'Profissional fornece',
    urgency: 'Urgente',
    clientName: 'Ana Mondlane',
    phone: '+258 84 552 1904',
    otpValidated: true,
    unlockCost: 45,
    unlockCostCoins: 8,
    unlocked: false,
    unlocksCount: 1,
    maxUnlocks: 3,
    unlockedByNames: ['ClimaFrio Maputo'],
    status: 'open',
    timeAgo: 'Há 12 minutos',
  },
  {
    id: 'lead-2',
    service: 'Reparação de Curtos e Quadros',
    specialtyId: 'sp-3-2',
    description: 'O quadro elétrico está a disparar sempre que ligo a chaleira e o termoacumulador.',
    province: 'Maputo Província',
    city: 'Matola',
    bairro: 'Liberdade',
    spaceType: 'Casa',
    materialsProvider: 'Profissional fornece',
    urgency: 'Urgente',
    clientName: 'João Macamo',
    phone: '+258 86 301 7742',
    otpValidated: true,
    unlockCost: 30,
    unlockCostCoins: 9,
    unlocked: false,
    unlocksCount: 0,
    maxUnlocks: 3,
    unlockedByNames: [],
    status: 'open',
    timeAgo: 'Há 35 minutos',
  },
  {
    id: 'lead-3',
    service: 'Explicações Escolares',
    specialtyId: 'sp-10-3',
    description: 'Aluno da 12ª classe a preparar-se para exames de admissão à UEM.',
    province: 'Sofala',
    city: 'Beira',
    bairro: 'Ponta Gêa',
    spaceType: 'Casa',
    materialsProvider: 'Cliente fornece',
    urgency: 'Próximos 7 dias',
    clientName: 'Fátima Cossa',
    phone: '+258 82 910 4411',
    otpValidated: true,
    unlockCost: 25,
    unlockCostCoins: 5,
    unlocked: false,
    unlocksCount: 2,
    maxUnlocks: 3,
    unlockedByNames: ['Centro Educar Beira', 'Prof. Mateus'],
    status: 'open',
    timeAgo: 'Há 1 hora',
  },
  {
    id: 'lead-4',
    service: 'Mudanças Residenciais (Camião/Txopela)',
    specialtyId: 'sp-9-1',
    description: 'Transporte de mobília de apartamento T2 dentro da cidade.',
    province: 'Nampula',
    city: 'Nampula Cidade',
    bairro: 'Muahivire',
    spaceType: 'Apartamento',
    materialsProvider: 'Profissional fornece',
    urgency: 'Próximos 30 dias',
    clientName: 'Edson Mucavele',
    phone: '+258 87 408 9920',
    otpValidated: true,
    unlockCost: 60,
    unlockCostCoins: 11,
    unlocked: false,
    unlocksCount: 0,
    maxUnlocks: 3,
    unlockedByNames: [],
    status: 'open',
    timeAgo: 'Há 2 horas',
  },
];

export const INITIAL_PERSISTED_STATE: TafeitoPersistedState = {
  profile: {
    firstName: 'TáFeito',
    lastName: 'Empresa',
    phone: '+258 879251295',
    email: 'chomarselemanej@gmail.com',
    bairroId: 'polana',
    isProfessionalEnabled: false,
    proBio: 'Empresa prestadora de serviços técnicos e domésticos verificados em Moçambique.',
    proSpecialties: ['limpeza-geral', 'canalizacao', 'eletricidade', 'ar-condicionado'],
    proMinPriceMzn: 450,
    proSpecialRequestsEnabled: true,
    proSpecialGroupIds: ['limpeza-casa', 'canalizacao-hidraulica', 'eletricidade-energia'],
    proAreaMode: 'BOTH',
    proRadiusKm: 15,
    proRegionIds: ['polana', 'sommerschield', 'matola-sede'],
    proMatchingProvinces: ['Maputo Cidade', 'Maputo Província'],
    proNotificationsEnabled: true,
    proSchedule: {
      Seg: ['manha', 'tarde'],
      Ter: ['manha', 'tarde'],
      Qua: ['manha', 'tarde'],
      Qui: ['manha', 'tarde'],
      Sex: ['manha', 'tarde'],
      Sáb: ['manha'],
      Dom: [],
    },
  },
  availability: 'NOW',
  walletBalanceMzn: 120,
  walletTransactions: [
    {
      id: 'tx-1',
      type: 'TOPUP',
      label: 'Carregamento M-Pesa',
      detail: 'Recarga inicial da conta empresarial',
      amountMzn: 120,
      dateLabel: 'Há 2 dias',
      msisdn: '879251295',
      provider: 'mpesa',
    },
  ],
  coinsBalance: 60,
  coinTransactions: [
    {
      id: 'ctx-1',
      type: 'BONUS',
      label: 'Bónus de Boas-Vindas',
      detail: 'Crédito inicial de moedas na plataforma TáFeito',
      coinsDelta: 60,
      dateLabel: 'Há 2 dias',
    },
  ],
  kycStatus: 'Pendente',
  idDocumentUrl: makeSampleBiSvg('TáFeito Serviços Lda', '110104598231B'),
  idDocumentType: 'BI',
  idDocumentNumber: '110104598231B',
  kycProfiles: INITIAL_KYC_PROFILES,
  specialties: ALL_61_SPECIALTIES,
  leadReviews: [],
  notifications: [
    {
      id: 'notif-1',
      leadId: 'lead-1',
      title: 'Novo pedido compatível: Limpeza e Manutenção de AC',
      detail: 'Maputo Cidade · Sommerschield · Urgente (8 Moedas)',
      province: 'Maputo Cidade',
      service: 'Limpeza e Manutenção de AC',
      read: false,
      createdAtLabel: 'Há 12 min',
    },
  ],
  professionals: [],
  orders: [],
  openOffers: [],
  messages: [],
  reviews: [],
  tickets: [],
  businessConfig: {
    supportPhone: '+258 879251295 / 852251295',
    supportEmail: 'chomarselemanej@gmail.com',
    mpesaNumber: '879251295 / 852251295',
    mpesaEntityCode: '400812',
    mpesaHolderName: 'TáFeito Serviços Moçambique, Lda',
    officeAddress: 'Av. 24 de Julho, nº 1420 · Maputo',
    nuit: '401829340',
  },
  leads: INITIAL_LEADS,
  companyVacancies: [],
  jobApplications: [],
};

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-comissao',
    question: 'A TáFeito cobra comissão ao cliente?',
    answer:
      'Não. Para o cliente, pedir orçamento e comparar propostas na TáFeito é 100% gratuito e sem comissões escondidas. Apenas os profissionais ou empresas utilizam moedas para desbloquear contactos ou publicar oportunidades.',
  },
  {
    id: 'faq-verificacao',
    question: 'Como funciona a verificação dos profissionais (BI ou Passaporte / KYC)?',
    answer:
      'Todos os prestadores e empresas submetem o Bilhete de Identidade (BI) ou o Passaporte no perfil. Enquanto o documento não for validado pela equipa operacional da TáFeito, a conta fica Pendente e não pode desbloquear contactos de clientes.',
  },
  {
    id: 'faq-preco-chegada',
    question: 'Posso ver a estimativa antes de pedir e acompanhar a chegada até à minha porta?',
    answer:
      'Sim. Antes de enviar o pedido consulta a referência de mercado e o modelo de orçamento gratuito; após a confirmação via WhatsApp, acompanha na secção de acompanhamento — desde Pedido Validado e A Caminho até Serviço Concluído.',
  },
  {
    id: 'faq-cancelamentos',
    question: 'Como funcionam os cancelamentos e reembolsos?',
    answer:
      'O cliente pode concluir ou cancelar o pedido sem qualquer custo antes da deslocação. Caso um profissional ou empresa desbloqueie um contacto falso ou spam, pode enviar a denúncia para análise operacional da TáFeito.',
  },
];

// =====================================================================
// Categorias de trabalho do profissional (até 5) — substituem as províncias
// nas notificações de ofertas.
// =====================================================================
export const MAX_PRO_CATEGORIES = 5;

export interface ProCategory {
  name: string;
  emoji: string;
  /** Palavras (sem acentos, minúsculas) que ligam um pedido a esta categoria. */
  keywords: string[];
}

export const PRO_CATEGORIES: ProCategory[] = [
  { name: 'Assistência Técnica', emoji: '🔧', keywords: ['assist', 'eletrodom', 'telemovel', 'telefone', 'reparacao de'] },
  { name: 'Eletricista', emoji: '⚡', keywords: ['eletric', 'solar', 'inversor', 'quadro'] },
  { name: 'Canalizador', emoji: '💧', keywords: ['canaliz', 'fuga', 'torneira', 'esquentador', 'sanita'] },
  { name: 'Construção e Obras', emoji: '👷', keywords: ['pedreir', 'construc', 'obra', 'reforma', 'alvenaria', 'tijoleira', 'telhado'] },
  { name: 'Pintura', emoji: '🎨', keywords: ['pint'] },
  { name: 'Serviços Domésticos', emoji: '🏠', keywords: ['domest', 'limpeza', 'diarista', 'jardin', 'empregada', 'lavandaria'] },
  { name: 'Informática e Redes', emoji: '💻', keywords: ['inform', 'wi-fi', 'wifi', 'rede', 'computador', 'software'] },
  { name: 'Ar Condicionado e Frio', emoji: '❄️', keywords: ['ar condicionado', 'climat', 'refriger', 'frigor', 'camara fria'] },
  { name: 'Aulas e Formação', emoji: '🎓', keywords: ['aula', 'explica', 'formacao', 'ingles', 'escolar'] },
  { name: 'Eventos e Catering', emoji: '🎉', keywords: ['evento', 'catering', 'festa', 'fotograf', 'decorac', 'pastelaria'] },
  { name: 'Moda e Beleza', emoji: '✂️', keywords: ['moda', 'beleza', 'cabeleir', 'manicure', 'maquilh', 'costur', 'barbeiro'] },
  { name: 'Autos e Mecânica', emoji: '🚗', keywords: ['auto', 'mecanic', 'carro', 'viatura', 'pneu'] },
];

export const PRO_CATEGORY_NAMES: string[] = PRO_CATEGORIES.map((c) => c.name);

export function normalizeForMatch(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Mantém só categorias válidas, sem repetidas, no máximo 5. */
export function sanitizeProCategories(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  for (const item of list) {
    if (typeof item === 'string' && PRO_CATEGORY_NAMES.includes(item) && !out.includes(item)) {
      out.push(item);
    }
    if (out.length >= MAX_PRO_CATEGORIES) break;
  }
  return out;
}

/** Um pedido interessa ao profissional se corresponder a alguma das suas categorias. Sem categorias = todos. */
export function leadMatchesProCategories(
  lead: { service: string; description?: string },
  categories: string[]
): boolean {
  if (categories.length === 0) return true;
  const hay = normalizeForMatch(`${lead.service} ${lead.description ?? ''}`);
  return categories.some((name) => {
    const cat = PRO_CATEGORIES.find((c) => c.name === name);
    if (!cat) return false;
    return (
      hay.includes(normalizeForMatch(cat.name)) ||
      cat.keywords.some((k) => hay.includes(k))
    );
  });
}

// =====================================================================
// Conteúdo da página inicial (marketplace direto)
// =====================================================================
export const HOME_TOP_SERVICES: { title: string; from: string; prefill: string }[] = [
  { title: 'Montagem de móveis', from: 'A partir de 650 MT', prefill: 'Montagem de móveis' },
  { title: 'Mudanças e Carretos', from: 'A partir de 1.500 MT', prefill: 'Mudanças e Carretos' },
  { title: 'Serviço de Pedreiro', from: 'A partir de 900 MT', prefill: 'Serviço de Pedreiro' },
  { title: 'Limpeza Residencial', from: 'A partir de 500 MT', prefill: 'Limpeza Residencial' },
  { title: 'Instalação de Ar Condicionado', from: 'A partir de 1.200 MT', prefill: 'Instalação de Ar Condicionado' },
];

export const HOME_POPULAR_SERVICES: string[] = [
  'Eletricista Residencial', 'Canalizador', 'Empregada Doméstica', 'Limpeza Residencial',
  'Pintor', 'Montagem de móveis', 'Mudanças e Carretos', 'Serviço de Pedreiro',
  'Técnico de Informática', 'Instalação de Ar Condicionado', 'Jardinagem', 'Cabeleireiro',
];

export const HOME_TIPS: { title: string; text: string; prefill: string; cta: string }[] = [
  {
    title: 'Como garantir a segurança na hora da contratação?',
    text: 'Verifique sempre o selo de identidade validada (BI, Passaporte ou DIRE dentro da validade) e as avaliações reais.',
    prefill: '',
    cta: 'Pedir serviço →',
  },
  {
    title: 'O que verificar antes de contratar um eletricista?',
    text: 'Descreva o problema com detalhes para receber um orçamento justo e sem surpresas no final.',
    prefill: 'Eletricista Residencial',
    cta: 'Pedir orçamento →',
  },
  {
    title: 'Qual a diferença entre diarista e empregada doméstica?',
    text: 'Saiba qual modalidade de contratação melhor atende à rotina da sua residência ou escritório.',
    prefill: 'Empregada Doméstica',
    cta: 'Pedir serviço →',
  },
];
