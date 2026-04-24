
import React, { createContext, useContext, useState, useEffect } from 'react';

export type Language = 'pt' | 'en' | 'fr' | 'es' | 'de';

interface TranslationData {
  [key: string]: {
    [K in Language]: string;
  };
}

const translations: TranslationData = {
  // Auth
  'welcome_back': { pt: 'Bem-vindo de volta', en: 'Welcome Back', fr: 'Bienvenue', es: 'Bienvenido de nuevo', de: 'Willkommen zurück' },
  'create_account': { pt: 'Criar conta', en: 'Create Account', fr: 'Créer um compte', es: 'Crear cuenta', de: 'Konto erstellen' },
  'login_desc': { pt: 'Introduza os seus dados para aceder ao FocusTime.', en: 'Enter your details to access FocusTime.', fr: 'Entrez vos coordonnées para accéder à FocusTime.', es: 'Introduzca sus datos para acceder a FocusTime.', de: 'Geben Sie Ihre Daten ein, um auf FocusTime zuzugreifen.' },
  'register_desc': { pt: 'Crie a sua conta e comece a gerir os seus grupos.', en: 'Create your account and start managing your groups.', fr: 'Créez votre compte et commencez à gérer vos groupes.', es: 'Crea tu cuenta y comienza a gestionar tus grupos.', de: 'Erstellen Sie Ihr Konto und verwalten Sie Ihre Gruppen.' },
  'email_label': { pt: 'Email Profissional', en: 'Professional Email', fr: 'E-mail professionnel', es: 'Correo profesional', de: 'Berufliche E-Mail' },
  'password_label': { pt: 'Password', en: 'Password', fr: 'Mot de passe', es: 'Contraseña', de: 'Passwort' },
  'login_btn': { pt: 'Fazer Login', en: 'Login', fr: 'Se connecter', es: 'Iniciar sesión', de: 'Einloggen' },
  'register_btn': { pt: 'Criar Conta Grátis', en: 'Create Free Account', fr: 'Créer un compte gratuit', es: 'Crear cuenta gratis', de: 'Kostenloses Konto' },
  'no_account': { pt: 'Ainda não tem conta?', en: "Don't have an account?", fr: "Vous n'avez pas de compte ?", es: '¿Aún no tienes cuenta?', de: 'Noch kein Konto?' },
  'have_account': { pt: 'Já possui uma conta?', en: 'Already have an account?', fr: 'Vous avez déjà um compte ?', es: '¿Ya tienes una cuenta?', de: 'Hast du schon ein Konto?' },
  'create_now': { pt: 'Criar agora', en: 'Register now', fr: 'Créer maintenant', es: 'Crear ahora', de: 'Jetzt erstellen' },
  'login_now': { pt: 'Fazer login', en: 'Login', fr: 'Se connecter', es: 'Iniciar sesión', de: 'Einloggen' },
  'connect_group': { pt: 'Ligar-se a um Grupo', en: 'Connect to a Group', fr: 'Se connecter à un groupe', es: 'Conectarse a un grupo', de: 'Mit einer Gruppe verbinden' },
  'demo_btn': { pt: 'Demonstração', en: 'Demo', fr: 'Démo', es: 'Demostración', de: 'Demo' },
  
  // Hero
  'hero_title': { pt: 'O Tempo É O Teu Maior Ativo.', en: 'Time Is Your Greatest Asset.', fr: 'Le temps est votre plus grand atout.', es: 'El tiempo es su mayor activo.', de: 'Zeit ist Ihr wertvollstes Gut.' },
  'hero_subtitle': { pt: 'Gere sessões de grupo, controle cronómetros em tempo real e leve a produtividade da sua equipa ao próximo nível com a técnica iLeve.', en: 'Manage group sessions, control timers in real-time, and take your team\'s productivity to the next level with the iLeve technique.', fr: 'Gérez les sessions de groupe, contrôlez les chronomètres em temps réel et faites passer la productivité de votre équipe au niveau supérieur grâce à la technique iLeve.', es: 'Gestione sesiones de grupo, controle cronómetros en tiempo real y lleve la productividad de su equipo al siguiente nivel con la técnica iLeve.', de: 'Verwalten Sie Gruppensitzungen, steuern Sie Timer in Echtzeit und heben Sie die Produktivität Ihres Teams mit der iLeve-Technik auf die nächste Stufe.' },
  'trust_text': { pt: 'confiam no FocusTime', en: 'trust FocusTime', fr: 'font confiance à FocusTime', es: 'confían en FocusTime', de: 'vertrauen FocusTime' },
  'trainers': { pt: 'treinadores', en: 'trainers', fr: 'entraîneurs', es: 'entrenadores', de: 'trainer' },
  
  // Form placeholders
  'full_name': { pt: 'Nome Completo', en: 'Full Name', fr: 'Nom complet', es: 'Nombre completo', de: 'Vollständiger Name' },
  'account_type': { pt: 'Tipo de Conta', en: 'Account Type', fr: 'Type de compte', es: 'Tipo de cuenta', de: 'Kontotyp' },
  'individual': { pt: 'Individual', en: 'Individual', fr: 'Individuel', es: 'Individual', de: 'Individuell' },
  'company': { pt: 'Empresa', en: 'Company', fr: 'Entreprise', es: 'Empresa', de: 'Unternehmen' },
  'forgot_key': { pt: 'Esqueceu-se?', en: 'Forgot?', fr: 'Oublié ?', es: '¿Olvidó?', de: 'Vergessen?' },
  
  // Dashboard
  'greet': { pt: 'Olá', en: 'Hello', fr: 'Bonjour', es: 'Hola', de: 'Hallo' },
  'dash_subtitle': { pt: 'Gere os seus temporizadores e sessões de grupo de forma simples.', en: 'Manage your timers and group sessions simply.', fr: 'Gérez vos chronomètres et vos sessions de groupe en toute simplicité.', es: 'Gestione sus temporizadores y sesiones de grupo de forma sencilla.', de: 'Verwalten Sie Ihre Timer und Gruppensitzungen ganz einfach.' },
  'new_group': { pt: 'Novo Grupo', en: 'New Group', fr: 'Nouveau groupe', es: 'Nuevo grupo', de: 'Neue Gruppe' },
  'active_parts': { pt: 'Participantes Ativos', en: 'Active Participants', fr: 'Participants actifs', es: 'Participantes activos', de: 'Aktive Teilnehmer' },
  'total_time': { pt: 'Tempo Total', en: 'Total Time', fr: 'Temps total', es: 'Tiempo total', de: 'Gesamtzeit' },
  'monthly_sessions': { pt: 'Sessões este mês', en: 'Sessions this month', fr: 'Sessions ce mois-ci', es: 'Sesiones este mes', de: 'Sitzungen diesen Monat' },
  'recent_groups': { pt: 'Grupos Recentes', en: 'Recent Groups', fr: 'Groupes récents', es: 'Groupes recientes', de: 'Aktuelle Gruppen' },
  'view_all': { pt: 'Ver todos os grupos', en: 'View all groups', fr: 'Voir tous les groupes', es: 'Ver todos los grupos', de: 'Alle Gruppen anzeigen' },
  'logout': { pt: 'Sair da conta', en: 'Logout', fr: 'Déconnexion', es: 'Cerrar sesión', de: 'Abmelden' },
  
  // Sidebar
  'sidebar_home': { pt: 'Início', en: 'Home', fr: 'Accueil', es: 'Inicio', de: 'Startseite' },
  'sidebar_groups': { pt: 'Grupos', en: 'Groups', fr: 'Groupes', es: 'Grupos', de: 'Gruppen' },
  'sidebar_reports': { pt: 'Relatórios', en: 'Reports', fr: 'Rapports', es: 'Informes', de: 'Berichte' },
  'sidebar_subscription': { pt: 'Assinatura', en: 'Subscription', fr: 'Abonnement', es: 'Suscripción', de: 'Abonnement' },
  'sidebar_settings': { pt: 'Definições', en: 'Settings', fr: 'Paramètres', es: 'Ajustes', de: 'Einstellungen' },
  'current_plan': { pt: 'PLANO ATUAL', en: 'CURRENT PLAN', fr: 'PLAN ACTUEL', es: 'PLAN ACTUAL', de: 'AKTUELLER PLAN' },
  'active_status': { pt: 'Ativo', en: 'Active', fr: 'Actif', es: 'Activo', de: 'Aktiv' },
  'unlimited_editions': { pt: 'Edições ilimitadas incluídas', en: 'Unlimited edits included', fr: 'Éditions illimitées incluses', es: 'Ediciones ilimitadas incluidas', de: 'Unbegrenzte Bearbeitungen inklusive' }
};

interface I18nContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextType | undefined>(undefined);

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>('en');

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('focustime_lang', lang);
    document.documentElement.lang = lang;
  };

  useEffect(() => {
    const savedLang = localStorage.getItem('focustime_lang') as Language;
    if (savedLang && ['pt', 'en', 'fr', 'es', 'de'].includes(savedLang)) {
      setLanguage(savedLang);
    } else {
      const browserLang = navigator.language.split('-')[0] as Language;
      if (['pt', 'en', 'fr', 'es', 'de'].includes(browserLang)) {
        setLanguage(browserLang);
      } else {
        setLanguage('pt'); // Default fallback
      }
    }
  }, []);

  const t = (key: string) => {
    return translations[key]?.[language] || key;
  };

  return (
    <I18nContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
};

export const useI18n = () => {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used within I18nProvider');
  return context;
};
