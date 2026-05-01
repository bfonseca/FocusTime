import React from 'react';
import { motion } from 'motion/react';
import { CreditCard, Receipt, Building2, Package, Check, ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { UserNav } from '../components/UserNav';

import { MainLayout } from '../components/MainLayout';

import { useI18n } from '../lib/i18n';
import { EditableText } from '../components/EditableText';

export function Billing() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { t } = useI18n();

  if (user?.userType !== 'COMPANY') {
    return (
      <MainLayout>
        <div className="flex flex-col items-center justify-center p-8 min-h-[60vh]">
          <h1 className="text-2xl font-black text-white uppercase italic tracking-widest mb-4"><EditableText tKey="billing_restricted_title" /></h1>
          <p className="text-zinc-500 mb-8 max-w-md text-center"><EditableText tKey="billing_restricted_desc" /></p>
          <button 
            onClick={() => navigate('/dashboard')}
            className="px-8 py-4 bg-zinc-900 text-white rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-zinc-800 transition-colors"
          >
            <EditableText tKey="billing_back_dashboard" />
          </button>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="pb-20 space-y-12">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <button 
              onClick={() => navigate(-1)}
              className="p-3 bg-white/5 border border-white/10 rounded-2xl hover:bg-white/10 transition-colors text-zinc-400 hover:text-white"
            >
              <ChevronLeft size={20} />
            </button>
            <div>
              <h1 className="text-xl font-black uppercase tracking-widest italic text-white flex items-center gap-3 leading-none">
                {t('sidebar_subscription')} <span className="text-[10px] text-neon-blue font-bold tracking-tighter not-italic bg-neon-blue/10 px-2 py-0.5 border border-neon-blue/20 rounded"><EditableText tKey="billing_portal_company" /></span>
              </h1>
              <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mt-1"><EditableText tKey="billing_subtitle" /></p>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
          {/* Main Info */}
          <div className="lg:col-span-2 space-y-12">
            <section>
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 bg-zinc-900 rounded-2xl flex items-center justify-center">
                  <Building2 size={20} className="text-primary" />
                </div>
                <h2 className="text-xl font-black uppercase italic tracking-widest"><EditableText tKey="billing_fiscal_data" /></h2>
              </div>

              <div className="bg-zinc-900/30 border border-zinc-800 p-8 rounded-[40px] space-y-8">
                <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest px-1"><EditableText tKey="billing_company_name" /></label>
                    <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl text-xs font-bold text-white">
                      {user.profile_meta?.companyName || '---'}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest px-1"><EditableText tKey="billing_vatin" /></label>
                    <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl text-xs font-bold text-white">
                      {user.profile_meta?.nif || '---'}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-zinc-500 tracking-widest px-1"><EditableText tKey="billing_address" /></label>
                  <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl text-xs font-bold text-white min-h-[80px]">
                    {user.profile_meta?.address || <EditableText tKey="billing_address_empty" />}
                  </div>
                </div>

                <button className="w-full py-4 bg-zinc-900 border border-zinc-800 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-zinc-800 transition-all">
                  <EditableText tKey="billing_request_change" />
                </button>
              </div>
            </section>

            <section>
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 bg-zinc-900 rounded-2xl flex items-center justify-center">
                  <Receipt size={20} className="text-primary" />
                </div>
                <h2 className="text-xl font-black uppercase italic tracking-widest"><EditableText tKey="billing_history" /></h2>
              </div>

              <div className="bg-zinc-900/30 border border-zinc-800 rounded-[40px] overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-zinc-950 border-b border-zinc-800">
                    <tr>
                      <th className="px-8 py-4 text-[10px] font-black uppercase text-zinc-500 tracking-widest"><EditableText tKey="billing_table_number" /></th>
                      <th className="px-8 py-4 text-[10px] font-black uppercase text-zinc-500 tracking-widest"><EditableText tKey="billing_table_date" /></th>
                      <th className="px-8 py-4 text-[10px] font-black uppercase text-zinc-500 tracking-widest"><EditableText tKey="billing_table_amount" /></th>
                      <th className="px-8 py-4 text-[10px] font-black uppercase text-zinc-500 tracking-widest text-right"><EditableText tKey="billing_table_action" /></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-900">
                    {[1, 2, 3].map(i => (
                      <tr key={i} className="hover:bg-zinc-900/50 transition-colors">
                        <td className="px-8 py-6 text-xs font-bold font-mono">FT-INV-2024-00{i}</td>
                        <td className="px-8 py-6 text-xs font-bold text-zinc-400 italic">2{i} Abr 2024</td>
                        <td className="px-8 py-6 text-xs font-black">€49.90</td>
                        <td className="px-8 py-6 text-right">
                          <button className="p-2 hover:bg-primary/20 rounded-lg text-primary transition-colors">
                            <CreditCard size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Sidebar Info */}
          <div className="space-y-8">
            <div className="bg-primary p-8 rounded-[40px] text-black italic">
              <Package size={32} className="mb-4" />
              <h3 className="font-black text-xl leading-none mb-2 uppercase"><EditableText tKey="billing_active_sub" /></h3>
              <p className="text-sm font-bold opacity-70 mb-8 uppercase tracking-tighter">
                <EditableText tKey="billing_renewal_prefix" /> 24 Mai 2024
              </p>
              
              <div className="bg-black text-white p-6 rounded-[24px]">
                <p className="text-[10px] font-black uppercase tracking-widest opacity-50 mb-1 leading-none"><EditableText tKey="billing_current_plan" /></p>
                <p className="text-lg font-black uppercase italic tracking-widest">{user.tier}</p>
              </div>
            </div>

            <div className="bg-zinc-900/30 border border-zinc-800 p-8 rounded-[40px]">
              <h3 className="text-xs font-black uppercase tracking-widest mb-6 border-b border-zinc-800 pb-4 italic"><EditableText tKey="billing_payment_method" /></h3>
              
              <div className="flex items-center gap-4 p-4 bg-zinc-950 border border-zinc-800 rounded-2xl mb-6">
                <div className="w-10 h-10 bg-zinc-900 rounded-xl flex items-center justify-center">
                  <CreditCard size={20} className="text-zinc-500" />
                </div>
                <div>
                  <p className="text-xs font-black italic">VISA •••• 4492</p>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase">Exp: 10/26</p>
                </div>
                <Check className="ml-auto text-emerald-500" size={16} />
              </div>

              <button className="w-full py-4 border border-zinc-800 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-zinc-900 transition-all">
                <EditableText tKey="billing_update_card" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
