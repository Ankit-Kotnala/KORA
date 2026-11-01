"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronRight, Ruler } from "lucide-react";

import { useAuth } from "@/components/auth-context";
import { useStore } from "@/components/store-context";
import { requestCustomOrderQuote, type CustomOrderQuote } from "@/lib/api";
import { fits, formatPrice, type FitSlug } from "@/lib/catalog";
import { storeProducts, type StoreProduct } from "@/lib/store-data";

type BodyType = "lean" | "athletic" | "regular" | "fuller";
type Issue = "waist" | "seat" | "thigh" | "length";
type Measurements = { waist: string; seat: string; thigh: string; inseam: string };

const bodyTypes: { id: BodyType; label: string; description: string; icon: string }[] = [
  { id: "lean", label: "Lean", description: "A closer fit through the frame", icon: "Ⅰ" },
  { id: "athletic", label: "Athletic", description: "A little more room through the thigh", icon: "Ⅱ" },
  { id: "regular", label: "Balanced", description: "Even proportions through the waist and leg", icon: "Ⅲ" },
  { id: "fuller", label: "Roomier", description: "Prefer a little extra ease", icon: "Ⅳ" },
];
const issues: { id: Issue; label: string; hint: string }[] = [
  { id: "waist", label: "Waist", hint: "Comfort through the waist" },
  { id: "seat", label: "Seat", hint: "Ease when seated" },
  { id: "thigh", label: "Thigh", hint: "Room to move" },
  { id: "length", label: "Length", hint: "Your preferred hem" },
];
const fitDescriptions: Record<FitSlug, string> = {
  straight: "A clean line from hip to hem, with an easy amount of room through the leg.",
  relaxed: "A little more space through the seat and thigh, balanced at the hem.",
  wide: "A fuller leg with extra ease throughout and a considered drape.",
};

export default function FitEngineFlow() {
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState(1);
  const [height, setHeight] = useState(174);
  const [weight, setWeight] = useState(70);
  const [bodyType, setBodyType] = useState<BodyType>("athletic");
  const [selectedFit, setSelectedFit] = useState<FitSlug>("relaxed");
  const [selectedIssues, setSelectedIssues] = useState<Issue[]>(["thigh"]);
  const [measurements, setMeasurements] = useState<Measurements>({ waist: "", seat: "", thigh: "", inseam: "" });
  const [showCustom, setShowCustom] = useState(false);
  const [quote, setQuote] = useState<CustomOrderQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const { user, authLoading, openAuthDialog } = useAuth();
  const { addToBag, setBagOpen } = useStore();
  const activeFit = fits.find((fit) => fit.slug === selectedFit) ?? fits[0];
  const recommendedProduct = storeProducts.find((product) => product.fit === selectedFit && product.category === "Jeans") ?? storeProducts[0];

  function toggleIssue(issue: Issue) {
    setSelectedIssues((current) => current.includes(issue) ? current.filter((item) => item !== issue) : [...current, issue]);
  }

  function updateMeasurement(key: keyof Measurements, value: string) {
    setMeasurements((current) => ({ ...current, [key]: value }));
    setQuote(null);
  }

  function findMyFit() {
    setStep(4);
  }

  async function requestQuote() {
    if (!user) {
      openAuthDialog({ message: "Sign in, then request your custom quote." });
      return;
    }
    if (Object.values(measurements).some((value) => !value.trim())) {
      setQuoteError("Add all four measurements to get a custom quote.");
      return;
    }
    setQuoteError(null);
    setQuoteLoading(true);
    try {
      const result = await requestCustomOrderQuote({
        fit: selectedFit,
        measurements: {
          waist: Number(measurements.waist),
          seat: Number(measurements.seat),
          thigh: Number(measurements.thigh),
          inseam: Number(measurements.inseam),
        },
      });
      setQuote(result);
    } catch (error) {
      setQuoteError(error instanceof Error ? error.message : "We couldn’t prepare a quote. Please try again.");
    } finally {
      setQuoteLoading(false);
    }
  }

  async function addMadeToMeasure() {
    if (!quote) return;
    const quoteProduct = storeProducts.find((product) => product.fit === quote.fit && product.category === "Jeans") ?? recommendedProduct;
    const customProduct: StoreProduct = {
      ...quoteProduct,
      id: `custom-${quote.quoteId}`,
      slug: "made-to-measure-pair",
      index: "CUSTOM",
      name: `${quote.fit[0].toUpperCase()}${quote.fit.slice(1)} made to measure`,
      label: "Made to measure",
      price: quote.price,
      description: "Your selected silhouette, adjusted around the measurements you shared.",
    };
    if (await addToBag(customProduct, String(quote.measurements.waist))) setBagOpen(true);
  }

  if (!started) return <main className="fit-landing">
    <section className="fit-intro">
      <div className="fit-intro-copy"><p className="eyebrow">KORA · Fit Guide</p><h1>Find a fit<br />that feels<br />right to you.</h1><p>Choose a shape you like, then share what matters most in the fit. We&apos;ll suggest a starting point. Measurements are optional if you&apos;d like a made-to-measure quote.</p><button type="button" className="button-dark" onClick={() => setStarted(true)}>Find your fit <ArrowRight size={16} /></button><span className="fit-time-note"><Check size={13} /> Measurements are optional</span></div>
      <div className="fit-intro-model"><Image src="/product-relaxed-fit.jpg" alt="A model wearing relaxed mid-blue jeans" fill loading="eager" fetchPriority="high" sizes="(max-width: 760px) 100vw, 55vw" /><div className="fit-axis"><span>WAIST</span><span>THIGH</span><span>KNEE</span><span>ANKLE</span></div><span className="fit-model-tag">A good place<br />to start.</span></div>
    </section>
    <section className="fit-principles"><div><span>01</span><p><strong>Choose a shape</strong><small>Straight, relaxed, or wide.</small></p></div><div><span>02</span><p><strong>Share your fit preferences</strong><small>Waist, seat, thigh, or length.</small></p></div><div><span>03</span><p><strong>Measurements if you want</strong><small>Add them for a custom quote.</small></p></div></section>
    <section className="fit-intro-bottom"><span className="eyebrow">FIT GUIDE / 001</span><p>A recommendation is a place to begin. You choose what feels right.</p><Link href="/jeans">Browse jeans <ChevronRight size={15} /></Link></section>
  </main>;

  return <main className="fit-flow-page">
    <div className="fit-flow-header section-shell"><Link href="/fit-engine" className="fit-back-link"><ArrowLeft size={15} /> Fit Guide</Link><span>FIND YOUR FIT</span><button type="button" onClick={() => { setStarted(false); setStep(1); }}>Start over</button></div>
    <div className="fit-stepper section-shell" aria-label={`Step ${step} of 4`}>
      {["Fit starting point", "Fit preference", "Measurements", "Your fits"].map((label, index) => <div className={step === index + 1 ? "fit-step active" : step > index + 1 ? "fit-step complete" : "fit-step"} key={label}><span>{step > index + 1 ? <Check size={13} /> : index + 1}</span><small>{label}</small>{index < 3 && <i />}</div>)}
    </div>
    <div className="fit-flow-content section-shell">
      {step === 1 && <section className="fit-question-layout"><div className="fit-question-copy"><p className="eyebrow">01 / A few basics</p><h1>Start with what feels closest.</h1><p>Choose the description that feels most like you. Next, you&apos;ll choose the shape you prefer.</p>
        <div className="fit-range-field"><label htmlFor="height-range">What&apos;s your height? <output>{height} cm</output></label><input id="height-range" type="range" min="140" max="205" value={height} onChange={(event) => setHeight(Number(event.currentTarget.value))} /><div><span>140 cm</span><span>205 cm</span></div></div>
        <div className="fit-range-field"><label htmlFor="weight-range">Weight (optional) <output>{weight} kg</output></label><input id="weight-range" type="range" min="40" max="130" value={weight} onChange={(event) => setWeight(Number(event.currentTarget.value))} /><div><span>40 kg</span><span>130 kg</span></div></div>
        <fieldset className="body-type-field"><legend>Which fit description feels closest to you?</legend><div className="body-type-grid">{bodyTypes.map((type) => <button type="button" className={bodyType === type.id ? "selected" : ""} key={type.id} onClick={() => setBodyType(type.id)} aria-pressed={bodyType === type.id}><i>{type.icon}</i><strong>{type.label}</strong><small>{type.description}</small></button>)}</div></fieldset>
        <button type="button" className="button-dark fit-next-button" onClick={() => setStep(2)}>Next <ArrowRight size={15} /></button>
      </div><aside className="fit-help-card"><div className="fit-help-icon"><Ruler size={18} /></div><strong>How this works</strong><p>Your chosen silhouette helps us suggest a starting pair. Measurements are only needed for a made-to-measure quote.</p><span><Check size={13} /> You choose your own size</span></aside><div className="fit-question-model"><Image src="/product-slim-fit.jpg" alt="A model wearing mid-blue slim-fit jeans" fill sizes="(max-width: 760px) 100vw, 36vw" /></div></section>}

      {step === 2 && <section className="fit-preference-step"><p className="eyebrow">02 / The way you like to wear it</p><h1>What feels right?</h1><p>Pick a silhouette to start with. You can change it later.</p><div className="fit-preference-grid">{fits.map((fit) => <button type="button" className={selectedFit === fit.slug ? "fit-preference-card selected" : "fit-preference-card"} key={fit.slug} onClick={() => { setSelectedFit(fit.slug); setQuote(null); }} aria-pressed={selectedFit === fit.slug}><span className="preference-photo"><Image src={fit.image} alt={fit.alt} fill sizes="(max-width: 760px) 90vw, 28vw" /></span><span className="preference-card-copy"><strong>{fit.name}</strong><small>{fitDescriptions[fit.slug]}</small><i>{selectedFit === fit.slug ? <Check size={15} /> : <span />}</i></span></button>)}</div><div className="fit-issue-choice"><p className="eyebrow">Which areas matter most to your fit?</p><div>{issues.map((issue) => <button type="button" key={issue.id} onClick={() => toggleIssue(issue.id)} className={selectedIssues.includes(issue.id) ? "selected" : ""} aria-pressed={selectedIssues.includes(issue.id)}><span>{issue.label}</span><small>{issue.hint}</small></button>)}</div></div><div className="fit-step-actions"><button type="button" className="button-light" onClick={() => setStep(1)}><ArrowLeft size={15} /> Back</button><button type="button" className="button-dark" onClick={() => setStep(3)}>Next <ArrowRight size={15} /></button></div></section>}

      {step === 3 && <section className="fit-measurement-step"><div><p className="eyebrow">03 / Optional, but more personal</p><h1>Do you know your measurements?</h1><p>No problem if you&apos;re unsure. A tailor or a pair of jeans you already own can help.</p><div className="measurement-help"><Ruler size={16} /><span>Measure in inches. You can edit these before a custom pair is made.</span></div><div className="fit-measurement-grid">{(["waist", "seat", "thigh", "inseam"] as const).map((key) => <label key={key}>{key === "inseam" ? "Inside leg" : key}<span><input type="number" min="1" max="80" value={measurements[key]} placeholder={key === "waist" ? "32" : key === "seat" ? "38" : key === "thigh" ? "23" : "32"} onChange={(event) => updateMeasurement(key, event.currentTarget.value)} /><small>in</small></span></label>)}</div><button type="button" className="text-link measurement-skip" onClick={findMyFit}>I&apos;ll add these later <ArrowRight size={14} /></button><div className="fit-step-actions"><button type="button" className="button-light" onClick={() => setStep(2)}><ArrowLeft size={15} /> Back</button><button type="button" className="button-dark" onClick={findMyFit}>See my fit <ArrowRight size={15} /></button></div></div><aside className="measurement-note"><span className="eyebrow">A quick note</span><h2>A helpful first estimate.</h2><p>These measurements give us a starting estimate. We&apos;ll confirm the details with you before making a custom pair.</p></aside></section>}

      {step === 4 && <section className="fit-results-step"><div className="fit-results-heading"><p className="eyebrow">04 / A place to start</p><h1>A good place to start.</h1><p>This follows the {activeFit.name.toLowerCase()} silhouette you chose. Use the fit notes and size guide as you decide.</p></div><div className="fit-result-card"><div className="fit-result-image"><Image src={recommendedProduct.image} alt={recommendedProduct.alt} fill sizes="(max-width: 760px) 100vw, 40vw" /><span>YOUR STARTING FIT</span></div><div className="fit-result-copy"><span className="result-index">KORA FIT / {activeFit.index}</span><h2>{activeFit.name}</h2><p>{fitDescriptions[selectedFit]}</p><div className="result-reason"><Check size={15} /><span>{selectedIssues.length ? `We’ve noted ${selectedIssues.join(" and ")} as fit priorities. Review the product notes as you choose a size.` : "This is a starting suggestion. You can explore other silhouettes and sizes whenever you like."}</span></div><Link href={`/product/${recommendedProduct.slug}`} className="button-dark">View this pair <ArrowRight size={15} /></Link><button type="button" className="result-custom-link" onClick={() => setShowCustom((open) => !open)}>{showCustom ? "Close made to measure" : "Explore made to measure"}<ChevronRight size={14} /></button></div></div>
        {showCustom && <div className="custom-fit-panel"><div><p className="eyebrow">Made to measure</p><h2>Put your measurements to work.</h2><p>Share four measurements for a quote. We&apos;ll save them to your account and confirm the pattern with you before making anything.</p></div><div className="custom-fit-form">{(["waist", "seat", "thigh", "inseam"] as const).map((key) => <label key={key}>{key === "inseam" ? "Inside leg" : key}<span><input type="number" min="1" max="80" value={measurements[key]} placeholder={key === "waist" ? "32" : key === "seat" ? "38" : key === "thigh" ? "23" : "32"} onChange={(event) => updateMeasurement(key, event.currentTarget.value)} /><small>in</small></span></label>)}<button type="button" className="button-dark" onClick={requestQuote} disabled={quoteLoading}>{quoteLoading ? "Preparing quote…" : "Get a quote"}<ArrowRight size={15} /></button>{quoteError && <p className="form-error" role="alert">{quoteError}</p>}{quote && <div className="custom-quote"><span>Made-to-measure estimate</span><strong>{formatPrice(quote.price)}</strong><small>{quote.leadTimeBusinessDays.min}–{quote.leadTimeBusinessDays.max} working days</small>{authLoading ? <button type="button" className="button-dark" disabled>Checking account…</button> : user ? <button type="button" className="button-dark" onClick={addMadeToMeasure}>Add custom pair to bag <ArrowRight size={15} /></button> : <button type="button" className="button-dark" onClick={() => openAuthDialog({ onSuccess: addMadeToMeasure })}>Sign in to add to bag <ArrowRight size={15} /></button>}</div>}</div></div>}
        <div className="fit-results-footer"><button type="button" className="button-light" onClick={() => setStep(3)}><ArrowLeft size={15} /> Edit measurements</button><button type="button" className="text-link" onClick={() => { setStarted(false); setStep(1); }}>Start over <ArrowRight size={14} /></button></div>
      </section>}
    </div>
  </main>;
}
