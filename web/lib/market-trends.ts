type Trend = {
  id: string;
  sector: string;
  title: string;
  unit: string;
  values: { period: string; value: number }[];
  source: string;
  url: string;
  note: string;
  question: string;
  companies?: { name: string; ticker: string }[];
};

export const trends: Trend[] = [
  {
    id: "cyber", sector: "Cyberbezpieczeństwo", title: "Incydenty zarejestrowane w Polsce", unit: "tys.",
    values: [{ period: "Lis 2025", value: 24.5 }, { period: "Wrz 2026", value: 19.2 },
      { period: "Paź 2026", value: 21.5 }, { period: "Lis 2026", value: 23.9 }],
    source: "CERT Polska · raport z listopada 2026", url: "https://cert.pl/uploads/docs/Podsumowanie_CERT_Polska_2026_11.pdf#page=5",
    note: "W listopadzie 2026 przyjęto 90,8 tys. zgłoszeń i zarejestrowano 23,9 tys. incydentów. Jeden incydent może mieć kilka zgłoszeń. Liczby zależą także od zgłaszalności i wykrywalności.",
    question: "Czy do 2030 rosną jednocześnie liczba incydentów i przychody dostawców zabezpieczeń? Porównaj kolejne raporty CERT z wynikami spółek.",
    companies: [{ name: "Okta", ticker: "OKTA" }, { name: "CrowdStrike", ticker: "CRWD" }, { name: "Cloudflare", ticker: "NET" }],
  },
  {
    id: "cyber-year", sector: "Cyberbezpieczeństwo", title: "Incydenty CERT Polska w ujęciu rocznym", unit: "tys.",
    values: [{ period: "2024", value: 103.449 }, { period: "2025", value: 260.783 }],
    source: "CERT Polska · raport roczny 2025", url: "https://cert.pl/uploads/docs/Raport_CP_2025.pdf#page=118",
    note: "W rocznym raporcie liczba incydentów wzrosła o ok. 152%. Najnowszy listopadowy odczyt był niższy niż w listopadzie rok wcześniej. Porównuj te same okresy i definicje.",
    question: "Czy wzrost utrzyma się w kolejnych pełnych latach? Oddziel zmiany w wykrywaniu i raportowaniu od zmian liczby incydentów.",
  },
  {
    id: "chips", sector: "Półprzewodniki", title: "Światowa sprzedaż chipów", unit: "mld USD",
    values: [{ period: "Paź 2025", value: 73.1 }, { period: "Wrz 2026", value: 172.6 }, { period: "Paź 2026", value: 182.7 }],
    source: "SIA / WSTS · sprzedaż za październik 2026",
    url: "https://www.semiconductors.org/global-semiconductor-sales-increase-5-9-month-to-month-in-october/",
    note: "Sprzedaż miesięczna w publikacji WSTS jest trzymiesięczną średnią kroczącą. Wartość sprzedaży obejmuje wpływ cen i liczby sprzedanych układów.",
    question: "Czy wzrost sprzedaży przekłada się na więcej zamówień, wyższe ceny czy oba zjawiska? Sprawdź segmenty w raportach producentów.",
    companies: [{ name: "Micron", ticker: "MU" }, { name: "Nvidia", ticker: "NVDA" }, { name: "Arm", ticker: "ARM" }],
  },
  {
    id: "robots", sector: "Robotyka", title: "Nowe roboty przemysłowe na świecie", unit: "szt.",
    values: [{ period: "2022", value: 552946 }, { period: "2025", value: 603307 }],
    source: "International Federation of Robotics · World Robotics 2026",
    url: "https://ifr.org/img/worldrobotics/Executive_Summary_WR_2026_-_Industrial_Robots.pdf#page=4",
    note: "IFR podaje, że liczba nowych instalacji w 2025 wzrosła o 11% wobec 2024. Na wykresie porównano 2025 z wcześniejszym rekordem z 2022.",
    question: "Które branże kupują roboty i czy przekłada się to na zamówienia producentów z Twojej listy?",
    companies: [{ name: "FANUC", ticker: "6954.T" }, { name: "Yaskawa Electric", ticker: "6506.T" }, { name: "Teradyne", ticker: "TER" }],
  },
  {
    id: "adoption", sector: "Wykorzystanie AI", title: "Firmy używające AI w Unii Europejskiej", unit: "%",
    values: [{ period: "2024", value: 13.5 }, { period: "2025", value: 20 }, { period: "2026", value: 32.5 }],
    source: "Eurostat · badanie ICT w przedsiębiorstwach", url: "https://ec.europa.eu/eurostat/web/products-eurostat-news/w/ddn-20261215-2",
    note: "Badanie dotyczy przedsiębiorstw zatrudniających co najmniej 10 osób. W Polsce odsetek w 2026 r. wyniósł 17,5%. Samo korzystanie z AI obejmuje różne zastosowania i różnych dostawców.",
    question: "Czy firmy jedynie testują narzędzia, czy zwiększają płatne wdrożenia? Porównaj adopcję z wynikami raportowanymi przez dostawców.",
    companies: [{ name: "Anthropic", ticker: "ANT" }, { name: "OpenAI", ticker: "prywatna:OpenAI" }, { name: "Microsoft", ticker: "MSFT" }],
  },
  {
    id: "consumer", sector: "Konsumenci", title: "Indeks nastrojów konsumentów w USA", unit: "pkt",
    values: [{ period: "Gru 2025", value: 52.9 }, { period: "Lis 2026", value: 51.5 }, { period: "Gru 2026*", value: 55.7 }],
    source: "University of Michigan · Surveys of Consumers",
    url: "https://www.sca.isr.umich.edu/?j=165916&jb=309&l=18_HTML&mid=100023879&sfmc_sub=26208797",
    note: "Grudzień 2026 to wstępny odczyt. Ankieta mierzy nastroje w USA. Faktyczne wydatki konsumentów można sprawdzić w odrębnych danych.",
    question: "Czy zmiana nastrojów pojawia się też w sprzedaży detalicznej, zakupach elektroniki lub sprzedaży e-commerce?",
  },
];
