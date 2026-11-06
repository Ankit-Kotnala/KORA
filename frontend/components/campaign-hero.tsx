"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Pause, Play } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";

type CampaignSlide = {
  label: string;
  eyebrow: string;
  title: ReactNode;
  description: string;
  image: string;
  imageAlt: string;
  href: string;
  action: string;
  sideNote: [string, string];
  imageCredit: string;
};

const campaignSlides: CampaignSlide[] = [
  {
    label: "The KORA fit",
    eyebrow: "KORA · Denim, made personal",
    title: <>Find the fit<br />that feels right.</>,
    description: "After trying store after store, I wanted a more thoughtful way to find jeans that feel right. KORA brings considered ready fits and made-to-measure options into one place.",
    image: "/kora-campaign.jpg",
    imageAlt: "A man in relaxed dark denim sitting on stone steps",
    href: "/jeans",
    action: "Shop jeans",
    sideNote: ["Ready fits", "Made to measure"],
    imageCredit: "A good fit, made easier.",
  },
  {
    label: "Room to move",
    eyebrow: "KORA · Ease in every detail",
    title: <>Room to move.<br />Made to feel yours.</>,
    description: "Relaxed denim with a little more room, shaped for long days, slow mornings, and everything in between.",
    image: "/kora-campaign-02.jpg",
    imageAlt: "A woman wearing relaxed dark indigo jeans on sunlit stone steps",
    href: "/jeans?q=relaxed",
    action: "Explore relaxed fits",
    sideNote: ["Relaxed fits", "Easy movement"],
    imageCredit: "Relaxed, by design.",
  },
  {
    label: "Denim for every day",
    eyebrow: "KORA · Made for your everyday",
    title: <>Good denim.<br />Your own pace.</>,
    description: "A considered cut, an easy fit, and denim that feels at home in your everyday rotation.",
    image: "/kora-campaign-03.jpg",
    imageAlt: "A man wearing relaxed black denim in a warm city passage",
    href: "/men",
    action: "Explore the collection",
    sideNote: ["Everyday denim", "Thoughtful fits"],
    imageCredit: "Made for the everyday.",
  },
];

export default function CampaignHero() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [manuallyPaused, setManuallyPaused] = useState(false);
  const slide = campaignSlides[activeSlide];

  useEffect(() => {
    if (manuallyPaused) return;
    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % campaignSlides.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [activeSlide, manuallyPaused]);

  return <section
    className="campaign-hero"
    aria-label="KORA campaign"
    aria-roledescription="carousel"
  >
    <div className="campaign-hero-media" aria-live="off">
      <Image key={slide.image} src={slide.image} alt={slide.imageAlt} fill priority={activeSlide === 0} sizes="100vw" className={`campaign-hero-image campaign-hero-image-${activeSlide}`} />
    </div>
    <div className="campaign-hero-shade" />
    <div className="campaign-copy" key={slide.label}>
      <span className="hero-overline">{slide.eyebrow}</span>
      <h1>{slide.title}</h1>
      <p>{slide.description}</p>
      <Link href={slide.href} className="button-light">{slide.action} <ArrowRight size={16} /></Link>
    </div>
    <div className="hero-side-note"><span>{slide.sideNote[0]}<br />{slide.sideNote[1]}</span><i /></div>
    <div className="hero-pagination" role="group" aria-label="Campaign controls">
      <button
        type="button"
        className="hero-autoplay-toggle"
        aria-label={manuallyPaused ? "Play campaign carousel" : "Pause campaign carousel"}
        aria-pressed={manuallyPaused}
        onClick={() => setManuallyPaused((paused) => !paused)}
      >{manuallyPaused ? <Play size={10} /> : <Pause size={10} />}</button>
      {campaignSlides.map((item, index) => <button
        key={item.label}
        type="button"
        className={index === activeSlide ? "active" : ""}
        aria-label={`Show slide ${index + 1}: ${item.label}`}
        aria-pressed={index === activeSlide}
        onClick={() => setActiveSlide(index)}
      ><span aria-hidden="true" /></button>)}
    </div>
    <span className="hero-image-credit" aria-live="polite">{slide.imageCredit}</span>
  </section>;
}
