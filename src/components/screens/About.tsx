import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Github, Instagram, Mail, Zap, Target, BarChart3, Users } from 'lucide-react';

interface AboutProps {
  onBack: () => void;
}

export const About: React.FC<AboutProps> = ({ onBack }) => {
  const features = [
    {
      icon: Zap,
      title: 'Gamified Focus',
      description: 'Transform your study sessions into immersive journeys',
    },
    {
      icon: Target,
      title: 'Smart Tracking',
      description: 'Track focus metrics, distractions, and personal growth',
    },
    {
      icon: BarChart3,
      title: 'Analytics Dashboard',
      description: 'Visualize your progress with detailed insights',
    },
    {
      icon: Users,
      title: 'Achievements',
      description: 'Earn badges and unlock milestones as you focus',
    },
  ];

  const socialLinks = [
    {
      icon: Github,
      label: 'GitHub',
      url: 'https://github.com/pokephantom98765',
      color: 'hover:text-slate-200',
    },
    {
      icon: Instagram,
      label: 'Instagram',
      url: 'https://instagram.com/abhi_guptha_24',
      color: 'hover:text-pink-400',
    },
    {
      icon: Mail,
      label: 'Email',
      url: 'mailto:pokephantom98765@gmail.com',
      color: 'hover:text-blue-400',
    },
  ];

  return (
    <div className="relative z-10 w-full px-4 py-8 sm:px-6 sm:py-12 [padding-bottom:calc(3rem+env(safe-area-inset-bottom))]">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto max-w-2xl"
      >
        <div className="mb-8 flex items-center justify-between sm:mb-10">
          <button
            type="button"
            onClick={onBack}
            className="cockpit-surface flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-white transition-colors hover:bg-white/10 active:scale-95"
            aria-label="Back to booking"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">About StudyTravel</h1>
          <div className="w-11" />
        </div>

        <div className="cockpit-surface mb-8 rounded-3xl p-6 sm:p-8">
          <h2 className="font-display mb-3 text-xl font-bold text-white sm:text-2xl">Welcome Aboard</h2>
          <p className="mb-4 leading-relaxed text-slate-300">
            StudyTravel Simulator is a gamified focus timer that transforms mundane study sessions into thrilling journeys. Whether you're boarding a flight, catching a train, or hitting the roads, every study minute becomes part of an adventure.
          </p>
          <p className="leading-relaxed text-slate-300">
            Designed to help you maintain focus, track progress, and celebrate wins, StudyTravel makes studying feel less like a chore and more like an expedition worth taking.
          </p>
        </div>

        <div className="mb-8">
          <h3 className="font-display mb-4 text-lg font-bold text-white sm:text-xl">Key Features</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {features.map((feature, idx) => {
              const IconComponent = feature.icon;
              return (
                <div
                  key={idx}
                  className="cockpit-surface rounded-2xl p-5 transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div className="mb-3 inline-flex rounded-lg bg-blue-500/15 p-2">
                    <IconComponent className="h-5 w-5 text-blue-400" />
                  </div>
                  <h4 className="mb-1.5 font-semibold text-white">{feature.title}</h4>
                  <p className="text-sm text-slate-400">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="cockpit-surface mb-8 rounded-3xl p-6 sm:p-8">
          <h3 className="font-display mb-4 text-lg font-bold text-white sm:text-xl">Creator</h3>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-lg font-semibold text-white">Tekulapalli Abhiram</p>
              <p className="text-sm text-slate-400">Full Stack Developer · Focus Enthusiast</p>
            </div>
            <div className="flex gap-3">
              {socialLinks.map((link, idx) => {
                const IconComponent = link.icon;
                return (
                  <a
                    key={idx}
                    href={link.url}
                    target={link.label !== 'Email' ? '_blank' : undefined}
                    rel={link.label !== 'Email' ? 'noopener noreferrer' : undefined}
                    className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/10 ${link.color}`}
                    title={link.label}
                  >
                    <IconComponent className="h-5 w-5" />
                  </a>
                );
              })}
            </div>
          </div>
        </div>

        <div className="cockpit-surface mb-10 rounded-2xl p-6">
          <h4 className="mb-3 font-semibold text-white">Built With</h4>
          <p className="text-sm leading-relaxed text-slate-300">
            React · TypeScript · Three.js · Tailwind CSS · Motion · Vite · Gemini API
          </p>
        </div>

        <div className="text-center">
          <p className="mb-5 text-sm text-slate-300">
            Ready to turn your study sessions into adventures?
          </p>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[48px] items-center justify-center rounded-xl bg-blue-600 px-8 py-3.5 font-semibold text-white shadow-[0_12px_28px_-8px_rgba(37,99,235,0.75)] transition-colors hover:bg-blue-500 active:scale-[0.985]"
          >
            Start Your Journey
          </button>
        </div>
      </motion.div>
    </div>
  );
};
