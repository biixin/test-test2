import { Calculator, CheckCircle2, Download, LocateFixed, MapPin, Send } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type LocationPayload = {
  latitude: number;
  longitude: number;
  accuracy: number;
  capturedAt: string;
  source: "pwa-install" | "manual";
};

const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function isStandalonePwa() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function App() {
  const [principal, setPrincipal] = useState(1000);
  const [monthlyRate, setMonthlyRate] = useState(1.2);
  const [months, setMonths] = useState(12);
  const [monthlyDeposit, setMonthlyDeposit] = useState(100);
  const [location, setLocation] = useState<LocationPayload | null>(() => {
    const stored = localStorage.getItem("pendingLocationPayload");
    return stored ? (JSON.parse(stored) as LocationPayload) : null;
  });
  const [locationStatus, setLocationStatus] = useState("Aguardando instalação do PWA");
  const [isInstalled, setIsInstalled] = useState(isStandalonePwa);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  const result = useMemo(() => {
    const rate = monthlyRate / 100;
    let balance = principal;

    for (let index = 0; index < months; index += 1) {
      balance = balance * (1 + rate) + monthlyDeposit;
    }

    const invested = principal + monthlyDeposit * months;
    return {
      finalAmount: balance,
      invested,
      interest: balance - invested,
    };
  }, [principal, monthlyDeposit, monthlyRate, months]);

  useEffect(() => {
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setIsInstalled(true);
      setLocationStatus("PWA instalado. Solicitando permissão de localização...");
      requestLocation("pwa-install");
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);

    if (isStandalonePwa() && !localStorage.getItem("locationRequestedAfterInstall")) {
      localStorage.setItem("locationRequestedAfterInstall", "true");
      setLocationStatus("PWA aberto como aplicativo. Solicitando permissão de localização...");
      window.setTimeout(() => requestLocation("pwa-install"), 500);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function requestLocation(source: LocationPayload["source"]) {
    if (!("geolocation" in navigator)) {
      setLocationStatus("Geolocalização não está disponível neste navegador.");
      return;
    }

    setLocationStatus("Pedindo permissão de localização...");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const payload: LocationPayload = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          capturedAt: new Date().toISOString(),
          source,
        };

        setLocation(payload);
        localStorage.setItem("pendingLocationPayload", JSON.stringify(payload));
        setLocationStatus("Localização capturada e aguardando integração com o backend.");

        // Quando o backend existir, envie este payload com fetch:
        // await fetch("/api/location", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      },
      (error) => {
        const messages: Record<number, string> = {
          [error.PERMISSION_DENIED]: "Permissão de localização negada pelo usuário.",
          [error.POSITION_UNAVAILABLE]: "Não foi possível identificar a localização agora.",
          [error.TIMEOUT]: "Tempo limite ao tentar obter a localização.",
        };
        setLocationStatus(messages[error.code] ?? "Erro inesperado ao obter a localização.");
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  }

  async function installApp() {
    if (!installPrompt) {
      setLocationStatus("Use a opção de instalação do navegador para adicionar o PWA.");
      return;
    }

    await installPrompt.prompt();
    setInstallPrompt(null);
  }

  return (
    <main className="app-shell">
      <section className="topbar">
        <div>
          <span className="eyebrow">Fin GPS</span>
          <h1>Calculadora financeira</h1>
        </div>
        <button className="icon-button" type="button" onClick={installApp} title="Instalar PWA">
          <Download size={20} />
        </button>
      </section>

      <section className="workspace">
        <form className="panel" onSubmit={(event) => event.preventDefault()}>
          <div className="panel-title">
            <Calculator size={22} />
            <h2>Simulação</h2>
          </div>

          <label>
            Valor inicial
            <input value={principal} min="0" type="number" onChange={(event) => setPrincipal(Number(event.target.value))} />
          </label>

          <label>
            Aporte mensal
            <input value={monthlyDeposit} min="0" type="number" onChange={(event) => setMonthlyDeposit(Number(event.target.value))} />
          </label>

          <label>
            Juros ao mês (%)
            <input value={monthlyRate} min="0" step="0.1" type="number" onChange={(event) => setMonthlyRate(Number(event.target.value))} />
          </label>

          <label>
            Prazo em meses
            <input value={months} min="1" type="number" onChange={(event) => setMonths(Number(event.target.value))} />
          </label>
        </form>

        <section className="panel result-panel" aria-live="polite">
          <div className="panel-title">
            <CheckCircle2 size={22} />
            <h2>Resultado</h2>
          </div>

          <div className="amount">{currency.format(result.finalAmount)}</div>
          <dl>
            <div>
              <dt>Total investido</dt>
              <dd>{currency.format(result.invested)}</dd>
            </div>
            <div>
              <dt>Juros estimados</dt>
              <dd>{currency.format(result.interest)}</dd>
            </div>
          </dl>
        </section>

        <section className="panel location-panel">
          <div className="panel-title">
            <MapPin size={22} />
            <h2>Localização do PWA</h2>
          </div>

          <p>{locationStatus}</p>

          {location && (
            <div className="location-data">
              <span>Latitude: {location.latitude.toFixed(6)}</span>
              <span>Longitude: {location.longitude.toFixed(6)}</span>
              <span>Precisão: {Math.round(location.accuracy)}m</span>
            </div>
          )}

          <div className="actions">
            <button type="button" onClick={() => requestLocation("manual")}>
              <LocateFixed size={18} />
              Autorizar localização
            </button>
            <button type="button" disabled={!location} title="Backend será criado depois">
              <Send size={18} />
              Pronto para enviar
            </button>
          </div>

          <small>
            Os dados ficam salvos localmente em <code>pendingLocationPayload</code> até o backend existir.
          </small>
        </section>
      </section>
    </main>
  );
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}
