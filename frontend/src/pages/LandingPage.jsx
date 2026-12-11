import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Upload,
  Cpu,
  ShieldCheck,
  Search,
  Bell,
  CheckCircle2,
  ArrowRight,
  FileCheck2,
} from 'lucide-react';
import api from '../services/api';

export default function LandingPage() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .get('/stats/public')
      .then((res) => {
        if (active && res.data?.data) {
          setStats(res.data.data);
        }
      })
      .catch(() => {
        // Backend may not be running in standalone frontend preview
      });
    return () => {
      active = false;
    };
  }, []);

  const steps = [
    {
      title: '1. Report Lost or Found Item',
      desc: 'Upload a clear photo along with category, date, location, and distinguishing details.',
      icon: Upload,
    },
    {
      title: '2. Smart Item Matching',
      desc: 'Our serverless matching engine scores item name, category, description keywords, and location proximity.',
      icon: Cpu,
    },
    {
      title: '3. Submit Verified Claim',
      desc: 'Owners review suggested matches, submit proof of ownership, and receive admin verification.',
      icon: ShieldCheck,
    },
    {
      title: '4. Safe Return & Tracking',
      desc: 'Real-time notifications track every claim until the item is securely marked as returned.',
      icon: CheckCircle2,
    },
  ];

  const features = [
    {
      title: 'Weighted Multi-Attribute Matching',
      desc: 'Calculates deterministic match percentages from item name, category, description overlap, and location — never random scores.',
      icon: Sparkles,
    },
    {
      title: 'Smart Search & Multi-Filters',
      desc: 'Filter lost and found reports by keyword, category, location, and date range in seconds.',
      icon: Search,
    },
    {
      title: 'Ownership Verification Workflow',
      desc: 'AI only suggests potential matches; claims require proof of ownership and administrator approval.',
      icon: FileCheck2,
    },
    {
      title: 'Instant In-App Notifications',
      desc: 'Stay updated whenever a claim is submitted, approved, rejected, or marked returned.',
      icon: Bell,
    },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
              <Sparkles className="h-3.5 w-3.5" />
              Weighted Item Matching + Full Claim Verification
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Smart Lost &amp; Found Management System
            </h1>
            <p className="mt-5 text-lg leading-relaxed text-slate-600">
              A centralized campus and organizational recovery platform that pairs structured item
              reporting with weighted metadata &amp; text similarity matching so lost belongings reunite
              with their rightful owners faster and more securely.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to="/register" className="btn-primary px-6 py-3 text-base">
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/login" className="btn-secondary px-6 py-3 text-base">
                Sign In
              </Link>
              <Link
                to="/browse"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-slate-600 hover:text-blue-600"
              >
                Browse Reports
              </Link>
            </div>
          </div>

          <div className="card-surface overflow-hidden p-6 sm:p-8">
            <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 p-6 text-white">
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
                Live Platform Overview
              </p>
              <h2 className="mt-1 text-2xl font-bold">End-to-End Recovery Pipeline</h2>
              <p className="mt-2 text-sm text-blue-100">
                From image upload in Supabase Storage to weighted item matching and admin claim verification.
              </p>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur">
                  <p className="text-2xl font-bold">{stats ? stats.totalLostItems : '—'}</p>
                  <p className="text-xs text-blue-100">Lost Reports</p>
                </div>
                <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur">
                  <p className="text-2xl font-bold">{stats ? stats.totalFoundItems : '—'}</p>
                  <p className="text-xs text-blue-100">Found Reports</p>
                </div>
                <div className="col-span-2 rounded-xl bg-white/10 p-3.5 backdrop-blur sm:col-span-1">
                  <p className="text-2xl font-bold">{stats ? stats.returnedItems : '—'}</p>
                  <p className="text-xs text-blue-100">Items Returned</p>
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                <p className="text-xs font-semibold text-blue-700">Student A (Lost Item)</p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  Uploads photo of misplaced college ID card at Library.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
                <p className="text-xs font-semibold text-emerald-700">Student B (Found Item)</p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  AI ranks visual + metadata match so owner can claim safely.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-t border-blue-100 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-slate-900">How It Works</h2>
            <p className="mt-2 text-slate-600">
              Four structured steps designed for accuracy, accountability, and speed.
            </p>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="card-surface p-6">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{step.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-slate-900">Platform Capabilities</h2>
            <p className="mt-2 text-slate-600">
              Built with React, Vercel Serverless Functions, and Supabase PostgreSQL.
            </p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="card-surface flex gap-4 p-6">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                    <Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{feat.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{feat.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
