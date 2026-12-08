import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, Text, TextInput, View, Pressable, SafeAreaView, Image, Platform, useWindowDimensions } from 'react-native';
import { Button, Card, Field, Header, Label } from './shared/components/UI.js';
import { useAppNavigation } from './shared/hooks/useAppNavigation.js';
import { useCatalog } from './features/catalog/useCatalog.js';
import { CatalogCities, CatalogSubcategories } from './features/catalog/CatalogSelectors.js';
import { CatalogBusinesses } from './features/catalog/CatalogBusinesses.js';
import { CatalogAvailability } from './features/catalog/CatalogAvailability.js';
import { CatalogAppConfig } from './features/catalog/CatalogAppConfig.js';
import { BusinessAccessScreen } from './features/auth/BusinessAccessScreen.js';
import { BusinessPanel } from './features/business/BusinessPanel.js';
import { RegistrationForm } from './features/auth/RegistrationForm.js';
import { CustomerAccessScreen } from './features/auth/CustomerAccessScreen.js';
import { RecoveryForm } from './features/auth/RecoveryForm.js';
import { VerificationForm } from './features/auth/VerificationForm.js';
import { CouponQrScreen, CustomerCouponList } from './features/coupons/CustomerCoupons.js';
import { QrScannerScreen } from './features/coupons/QrScannerScreen.js';
import { CustomerNearbyCatalog } from './features/catalog/CustomerNearbyCatalog.js';
import { CustomerFavorites } from './features/profile/CustomerFavorites.js';
import { useFavorites } from './features/profile/useFavorites.js';
import { BusinessProfileView } from './features/business/BusinessProfileView.js';
import { getPublicProfilePalette } from './features/business/publicProfileLayout.js';
import { CustomerProfileScreen } from './features/profile/CustomerProfileScreen.js';
import { DesktopHeader } from './shared/components/DesktopHeader.js';
import { DesktopFooter } from './shared/components/DesktopFooter.js';
import { DesktopCatalog } from './features/catalog/DesktopCatalog.js';
import { DesktopProfile } from './features/profile/DesktopProfile.js';
import { DesktopCouponDetail } from './features/coupons/DesktopCouponDetail.js';
import { DesktopMemberGate } from './features/profile/DesktopMemberGate.js';
import { authApi } from './services/api/auth.service';
import { clearAuthSession, restoreAuthSession, saveAuthSession } from './features/auth/authSessionStorage.js';
import { customerLocationFromUser } from './features/location/customerLocation.js';
import { colors as C } from './shared/theme/colors.js';

function App() {
  const { width } = useWindowDimensions();
  // El catálogo es público en ambos formatos; solo las acciones de miembro piden acceso.
  const { screen, goTo: go } = useAppNavigation('Inicio');
  // La pantalla consume el catálogo mediante el hook, sin llamar fetch directamente.
  const { catalog, loading: catalogLoading, error: catalogError } = useCatalog();
  const favorites = useFavorites();
  const [selectedCity, setSelectedCity] = React.useState(null);
  const [selectedSubcategory, setSelectedSubcategory] = React.useState(null);
  const [selectedCoupon, setSelectedCoupon] = React.useState(null);
  const [businessSession, setBusinessSession] = React.useState(null);
  const [customerSession, setCustomerSession] = React.useState(null);
  const [logoutConfirmation, setLogoutConfirmation] = React.useState(null);
  const [authReady, setAuthReady] = React.useState(false);
  const [customerLocation, setCustomerLocation] = React.useState(null);
  const [selectedStore, setSelectedStore] = React.useState(null);
  const [registrationRole, setRegistrationRole] = React.useState('customer');
  const [pendingRegistration, setPendingRegistration] = React.useState(null);
  const [memberGateVisible, setMemberGateVisible] = React.useState(false);
  const [memberGateIntent, setMemberGateIntent] = React.useState('profile');
  const [postLoginDestination, setPostLoginDestination] = React.useState('Inicio');
  const isDesktop = Platform.OS === 'web' && width >= 1024;
  const activeCustomerLocation = customerLocation || customerLocationFromUser(customerSession?.user);
  const isDesktopExperience = isDesktop && ['Inicio', 'Cupones', 'Favoritos', 'Perfil', 'Negocio', 'DetalleNegocio', 'Cupón QR', 'Buscar'].includes(screen);
  const showDesktopHeader = isDesktop && (isDesktopExperience || screen === 'Acceso');
  const businessProfilePalette = screen === 'DetalleNegocio' && selectedStore
    ? getPublicProfilePalette(selectedStore.companyId?.publicProfileLayout?.theme)
    : null;
  const screenBackgroundColor = businessProfilePalette?.page || C.bg;
  // El perfil público del negocio ocupa el ancho de escritorio; las demás vistas conservan su límite de lectura.
  const contentMaxWidth = isDesktopExperience ? (screen === 'DetalleNegocio' ? '100%' : 1440) : ['Acceso', 'Perfil', 'Favoritos', 'Negocio', 'DetalleNegocio', 'Buscar', 'Cupón QR', 'Recuperar', 'Crear cuenta', 'Verificar'].includes(screen) ? 560 : 960;
  React.useEffect(() => {
    let active = true;
    restoreAuthSession()
      .then((savedAuth) => {
        if (!active || !savedAuth) return;
        if (savedAuth.accountType === 'business') setBusinessSession(savedAuth.session);
        else {
          setCustomerSession(savedAuth.session);
          setCustomerLocation(customerLocationFromUser(savedAuth.session.user));
        }
      })
      .catch(() => {})
      .finally(() => { if (active) setAuthReady(true); });
    return () => { active = false; };
  }, []);

  React.useEffect(() => {
    // Si el navegador vuelve del emulador móvil al ancho de escritorio, mostrar el catálogo web.
    if (authReady && isDesktop && screen === 'Acceso' && !customerSession && !businessSession) go('Inicio');
  }, [authReady, isDesktop, screen, customerSession, businessSession, go]);
  const finishCustomerAuthentication = (session) => {
    setCustomerSession(session);
    setBusinessSession(null);
    saveAuthSession(session, 'customer').catch(() => {});
    setCustomerLocation(customerLocationFromUser(session?.user));
    const destination = postLoginDestination === 'Escanear QR' ? 'Escanear QR' : isDesktop ? 'Perfil' : screen === 'Favoritos' ? 'Favoritos' : postLoginDestination;
    setPostLoginDestination('Inicio');
    go(destination);
  };
  const updateCustomerSession = (session) => {
    setCustomerSession(session);
    saveAuthSession(session, 'customer').catch(() => {});
    setCustomerLocation(customerLocationFromUser(session?.user));
  };
  const finishBusinessAuthentication = (session) => {
    setBusinessSession(session);
    setCustomerSession(null);
    saveAuthSession(session, 'business').catch(() => {});
    go('PanelNegocio');
  };
  const logoutCustomer = () => {
    setCustomerSession(null);
    setCustomerLocation(null);
    clearAuthSession().catch(() => {});
    go(isDesktop ? 'Inicio' : 'Acceso');
  };
  const logoutBusiness = () => {
    setBusinessSession(null);
    clearAuthSession().catch(() => {});
    go('Acceso');
  };
  // Solo se cierra la sesión después de que la persona confirme su decisión.
  const requestCustomerLogout = () => setLogoutConfirmation('customer');
  const requestBusinessLogout = () => setLogoutConfirmation('business');
  const confirmLogout = () => {
    const accountType = logoutConfirmation;
    setLogoutConfirmation(null);
    if (accountType === 'customer') logoutCustomer();
    if (accountType === 'business') logoutBusiness();
  };
  const openCustomerDestination = (destination) => {
    if (!authReady) return;
    if (!customerSession) {
      setPostLoginDestination(destination);
      go('Acceso');
      return;
    }
    go(destination);
  };
  const navigateDesktop = (destination) => {
    if (!authReady) return;
    if (['Perfil', 'Favoritos'].includes(destination) && !customerSession) {
      setMemberGateIntent(destination === 'Favoritos' ? 'favorites' : 'profile');
      setMemberGateVisible(true);
      return;
    }
    go(destination);
  };
  const openCoupon = (coupon) => {
    if (!authReady) return;
    setSelectedCoupon(coupon);
    setSelectedStore(null);
    if (!isDesktop && !customerSession) {
      setPostLoginDestination('Cupón QR');
      go('Acceso');
      return;
    }
    go(isDesktop ? 'Negocio' : 'Cupón QR');
  };
  const openStore = (store) => { setSelectedStore(store); setSelectedCoupon(null); go('DetalleNegocio'); };
  const content = () => {
    if (!authReady) return <Text style={{ color: C.muted, textAlign: 'center', padding: 24 }}>Verificando tu sesión…</Text>;
    if (isDesktop && ['Inicio', 'Buscar', 'Cupones'].includes(screen)) return <DesktopCatalog stores={catalog.stores} coupons={catalog.coupons} categories={catalog.categories} cities={catalog.cities} location={activeCustomerLocation} onLocationChange={setCustomerLocation} alerts={catalog.alerts} loading={catalogLoading} error={catalogError} onOpenCoupon={openCoupon} onOpenStore={openStore} showAllCoupons={screen !== 'Inicio'} isFavoriteCoupon={favorites.isFavoriteCoupon} isFavoriteStore={favorites.isFavoriteStore} onToggleCoupon={favorites.toggleCoupon} onToggleStore={favorites.toggleStore} favoritesReady={favorites.ready} />;
    if (screen === 'DetalleNegocio') return <BusinessProfileView store={selectedStore} stores={catalog.stores} coupons={catalog.coupons} serviceHours={catalog.serviceHours} desktop={isDesktop} onBack={() => go('Inicio')} onOpenCoupon={openCoupon} onOpenStore={openStore} isFavoriteCoupon={favorites.isFavoriteCoupon} isFavoriteStore={favorites.isFavoriteStore} onToggleCoupon={favorites.toggleCoupon} onToggleStore={favorites.toggleStore} favoritesReady={favorites.ready} />;
    if (screen === 'Favoritos') {
      if (!customerSession && !isDesktop) return <CustomerAccessScreen onAuthenticated={(session, accountType) => { if (accountType === 'business') finishBusinessAuthentication(session); else finishCustomerAuthentication(session); }} onRegister={(role) => { setPostLoginDestination('Favoritos'); setRegistrationRole(role); go('Crear cuenta'); }} />;
      if (!customerSession) return null;
      return <CustomerFavorites coupons={catalog.coupons} stores={catalog.stores} couponIds={favorites.couponIds} storeIds={favorites.storeIds} ready={favorites.ready} loading={catalogLoading} onOpenCoupon={openCoupon} onOpenStore={openStore} onToggleCoupon={favorites.toggleCoupon} onToggleStore={favorites.toggleStore} isFavoriteCoupon={favorites.isFavoriteCoupon} isFavoriteStore={favorites.isFavoriteStore} desktop={isDesktop} />;
    }
    if (isDesktop && screen === 'Perfil') return customerSession ? <DesktopProfile session={customerSession} coupons={catalog.coupons} stores={catalog.stores} favoriteCouponIds={favorites.couponIds} onSessionChange={updateCustomerSession} onLocationChange={setCustomerLocation} onExplore={() => go('Cupones')} onLogout={requestCustomerLogout} isFavoriteCoupon={favorites.isFavoriteCoupon} onToggleCoupon={favorites.toggleCoupon} favoritesReady={favorites.ready} /> : null;
    if (isDesktop && ['Negocio', 'Cupón QR'].includes(screen)) {
      const relatedStore = selectedStore || catalog.stores.find((store) => Number(store.id) === Number(selectedCoupon?.storeId?.id ?? selectedCoupon?.storeId)) || selectedCoupon?.storeId || null;
      return <DesktopCouponDetail coupon={selectedCoupon} store={relatedStore} coupons={catalog.coupons} isAuthenticated={!!customerSession} onRequireAuth={() => { setMemberGateIntent('coupon'); setMemberGateVisible(true); }} onBack={() => go(screen === 'Cupón QR' ? 'Perfil' : 'Inicio')} onSelectCoupon={(coupon) => { setSelectedCoupon(coupon); setSelectedStore(null); }} isFavoriteCoupon={favorites.isFavoriteCoupon} onToggleCoupon={favorites.toggleCoupon} favoritesReady={favorites.ready} />;
    }
    if (screen === 'Cupón QR') return <CouponQrScreen coupon={selectedCoupon} onBack={() => go('Perfil')} isFavoriteCoupon={favorites.isFavoriteCoupon} onToggleCoupon={favorites.toggleCoupon} favoritesReady={favorites.ready} />;
    if (screen === 'Escanear QR') return <QrScannerScreen customerToken={customerSession?.accessToken} onBack={() => go('Inicio')} onRequireAuth={() => { setPostLoginDestination('Escanear QR'); go('Acceso'); }} />;
    if (!isDesktop && screen === 'Perfil') return customerSession
      ? <CustomerProfileScreen session={customerSession} coupons={catalog.coupons} stores={catalog.stores} favoriteCouponIds={favorites.couponIds} onSessionChange={updateCustomerSession} onLocationChange={setCustomerLocation} onExplore={() => go('Buscar')} onLogout={requestCustomerLogout} isFavoriteCoupon={favorites.isFavoriteCoupon} onToggleCoupon={favorites.toggleCoupon} favoritesReady={favorites.ready} />
      : <CustomerAccessScreen onAuthenticated={(session, accountType) => { if (accountType === 'business') finishBusinessAuthentication(session); else finishCustomerAuthentication(session); }} onRegister={(role) => { setRegistrationRole(role); go('Crear cuenta'); }} />;
    if (screen === 'Recuperar') return <RecoveryForm onBack={() => go('Acceso')} />;
    if (screen === 'Verificar') return pendingRegistration ? <VerificationForm registration={pendingRegistration} onBack={() => go('Crear cuenta')} onVerify={async (code) => { const session = await authApi.verifyRegistration(pendingRegistration.email, code); setPendingRegistration(null); if (session.user.role === 'business') finishBusinessAuthentication(session); else finishCustomerAuthentication(session); }} onResend={async () => { const response = await authApi.resendRegistrationCode(pendingRegistration.email); setPendingRegistration((current) => ({ ...current, developmentCode: response.developmentCode || '' })); return response; }} /> : <CustomerAccessScreen onAuthenticated={(session, accountType) => { if (accountType === 'business') finishBusinessAuthentication(session); else finishCustomerAuthentication(session); }} onRegister={(role) => { setRegistrationRole(role); go('Crear cuenta'); }} />;
    if (screen === 'Crear cuenta') return <RegistrationForm role={registrationRole} onRoleChange={setRegistrationRole} onBack={() => go('Acceso')} onContinue={async (payload) => { const registration = await authApi.register(payload); setPendingRegistration({ ...registration, ...payload }); go('Verificar'); }} />;
    if (screen === 'AccesoNegocio') return <BusinessAccessScreen onBack={() => go('Acceso')} onRegister={() => { setRegistrationRole('business'); go('Crear cuenta'); }} onAuthenticated={finishBusinessAuthentication} />;
    if (screen === 'PanelNegocio' && businessSession) return <BusinessPanel session={businessSession} onBack={() => go('Acceso')} onLogout={requestBusinessLogout} />;
    if (screen === 'PanelNegocio') return <BusinessAccessScreen onBack={() => go('Inicio')} onRegister={() => { setRegistrationRole('business'); go('Crear cuenta'); }} onAuthenticated={finishBusinessAuthentication} />;
    if (screen === 'Acceso') return <CustomerAccessScreen onAuthenticated={(session, accountType) => { if (accountType === 'business') finishBusinessAuthentication(session); else finishCustomerAuthentication(session); }} onRegister={(role) => { setRegistrationRole(role); go('Crear cuenta'); }} />;
    if (screen === 'Inicio') return <CustomerNearbyCatalog stores={catalog.stores} coupons={catalog.coupons} categories={catalog.categories} cities={catalog.cities} location={activeCustomerLocation} onLocationChange={setCustomerLocation} onViewAllCoupons={() => go('Buscar')} alerts={catalog.alerts} loading={catalogLoading} error={catalogError} onOpenCoupon={openCoupon} onOpenStore={openStore} isFavoriteCoupon={favorites.isFavoriteCoupon} isFavoriteStore={favorites.isFavoriteStore} onToggleCoupon={favorites.toggleCoupon} onToggleStore={favorites.toggleStore} favoritesReady={favorites.ready} />;
    if (!isDesktop && screen === 'Buscar') return <CustomerNearbyCatalog title="Explorar cupones" stores={catalog.stores} coupons={catalog.coupons} categories={catalog.categories} cities={catalog.cities} location={activeCustomerLocation} onLocationChange={setCustomerLocation} loading={catalogLoading} error={catalogError} onBack={() => go('Inicio')} onOpenCoupon={openCoupon} onOpenStore={openStore} showAllCoupons isFavoriteCoupon={favorites.isFavoriteCoupon} isFavoriteStore={favorites.isFavoriteStore} onToggleCoupon={favorites.toggleCoupon} onToggleStore={favorites.toggleStore} favoritesReady={favorites.ready} />;
    if (screen === 'InicioAnterior') return <>
      {/* Estas selecciones muestran ciudades y subcategorías reales de PostgreSQL. */}
      <Header title="QPONS VIP · McAllen, TX" back={() => go('Acceso')} />

      {catalogLoading && <Text style={{ color: C.muted, marginBottom: 10 }}>Conectando con el catálogo...</Text>}
      {catalogError && <Text style={{ color: C.pink, marginBottom: 10 }}>No se pudo conectar con NestJS. Revisa que el backend esté encendido.</Text>}
      {!catalogLoading && !catalogError && <Text style={{ color: C.green, marginBottom: 10 }}>● {catalog.coupons.length} promociones y {catalog.categories.length} categorías cargadas</Text>}
      <TextInput placeholder="⌕  Buscar comercios, cortes gourmet..." style={{ backgroundColor: C.white, borderRadius: 28, padding: 16, marginBottom: 14 }} /><Text style={{ color: C.green, marginBottom: 20 }}>● 142 promociones activas hoy</Text><Label>COLECCIONES</Label><View style={{ flexDirection: 'row', gap: 8, marginVertical: 14 }}><Button secondary style={{ marginTop: 0 }}>🍔 Restaurantes</Button><Button secondary style={{ marginTop: 0 }}>✦ Nightlife</Button></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}><Text style={{ color: C.navy, fontSize: 23, fontWeight: '800' }}>Exclusivas VIP</Text><Text style={{ color: C.pink, backgroundColor: '#FFE0E5', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4, fontSize: 11, fontWeight: '700', marginLeft: 9 }}>NUEVOS</Text><Text style={{ color: C.pink, marginLeft: 'auto', fontWeight: '600' }} onPress={() => go('Negocio')}>Ver catálogo  ›</Text></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -4, marginBottom: 8 }} contentContainerStyle={{ paddingHorizontal: 4, paddingBottom: 4 }}>{[
        { name: 'Tacos Kissi Restaurant', category: 'RESTAURANTES • FUSIÓN', discount: '-20% OFF', saving: '$150 - $400 MXN', image: 'https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=640&h=360&q=80', description: 'Especialidad en comida mexicana, mariscos y sushi fresco.' },
        { name: 'The Glow Medspa', category: 'BEAUTY & SPA', discount: '-25% OFF', saving: 'Hasta $1,200 MXN', image: 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=640&h=360&q=80', description: 'Tratamientos faciales y cuidado rejuvenecedor.' },
        { name: 'Sonora Prime Grill', category: 'RESTAURANTES • CORTES', discount: '2x1 VIP', saving: '$650 MXN', image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=640&h=360&q=80', description: 'Cortes prime y cocina de autor para disfrutar.' },
      ].map((offer) => <View key={offer.name} style={{ width: 270, backgroundColor: C.white, borderRadius: 18, overflow: 'hidden', marginHorizontal: 6, borderWidth: 1, borderColor: '#EEF0F5' }}><View style={{ height: 142, backgroundColor: C.pale, justifyContent: 'space-between', padding: 10 }}><Image source={{ uri: offer.image }} style={{ position: 'absolute', width: '100%', height: '100%' }} /><Text style={{ alignSelf: 'flex-start', color: C.white, backgroundColor: 'rgba(16,27,48,0.88)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, fontWeight: '800' }}>{offer.discount}</Text><Text style={{ alignSelf: 'flex-end', color: C.navy, backgroundColor: C.white, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 5, fontSize: 10 }}>Válido en sucursal</Text></View><View style={{ padding: 14 }}><Text style={{ color: C.pink, fontSize: 10, fontWeight: '800', marginBottom: 7 }}>{offer.category}</Text><Label style={{ fontSize: 16 }}>{offer.name}</Label><Text numberOfLines={2} style={{ color: C.muted, fontSize: 12, lineHeight: 17, marginTop: 5, minHeight: 34 }}>{offer.description}</Text><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#F0F2F8', marginTop: 10, paddingTop: 10 }}><View><Text style={{ color: C.muted, fontSize: 9 }}>AHORRO ESTIMADO</Text><Text style={{ color: C.pink, fontSize: 12, fontWeight: '800' }}>{offer.saving}</Text></View><Pressable onPress={() => go('Negocio')} style={{ backgroundColor: C.pale, borderRadius: 18, paddingHorizontal: 11, paddingVertical: 8 }}><Text style={{ color: C.navy, fontSize: 11, fontWeight: '700' }}>Ver cupón  ›</Text></Pressable></View></View></View>)}</ScrollView>
      <Label style={{ fontSize: 22, marginVertical: 12 }}>Cerca de tu ubicación</Label>{['Tacos Kissi McAllen', 'The Glow Medspa', 'Sonora Prime Grill'].map((n, i) => <Card key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}><Image source={{ uri: 'https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=240&h=240&q=80' }} style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: C.pale }} /><View style={{ flex: 1 }}><Text style={{ color: C.green }}>● Abierto ahora · {i ? '2.4 km' : '1.2 km'}</Text><Label style={{ fontSize: 19, marginTop: 5 }}>{n}</Label><Text style={{ color: C.muted }}>Restaurante y experiencias VIP</Text><Text onPress={() => go('Negocio')} style={{ color: C.pink, marginTop: 7 }}>Canjear VIP →</Text></View></Card>)}
      <View style={{ marginTop: 20 }}>
        <Label style={{ fontSize: 20, marginBottom: 10 }}>Explora por ubicación y categoría</Label>
        <CatalogCities cities={catalog.cities} selectedCity={selectedCity} onSelect={setSelectedCity} />
        <CatalogSubcategories subcategories={catalog.subcategories} onSelect={setSelectedSubcategory} />
        {selectedSubcategory && <Text style={{ color: C.pink, fontSize: 11, marginBottom: 8 }}>Subcategoría seleccionada: {selectedSubcategory.name}</Text>}
        <CatalogBusinesses companies={catalog.companies} stores={catalog.stores} selectedCity={selectedCity} />
        <CatalogAvailability alerts={catalog.alerts} serviceHours={catalog.serviceHours} />
        <CatalogAppConfig storeConfig={catalog.storeConfig} />
      </View>
    </>;
    if (screen === 'Buscar') return <>
      <Header title="Buscar" back={() => go('Inicio')} />
      <Text style={{ color: C.navy, fontSize: 24, fontWeight: '800', marginBottom: 5 }}>¿Qué se te antoja hoy?</Text>
      <Text style={{ color: C.muted, fontSize: 12, marginBottom: 15 }}>Encuentra experiencias y beneficios VIP cerca de ti.</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, borderRadius: 18, paddingHorizontal: 14, borderWidth: 1, borderColor: '#E9EDF5', height: 52, marginBottom: 18 }}><Text style={{ color: C.pink, fontSize: 19, marginRight: 9 }}>⌕</Text><TextInput placeholder="Comercio, platillo o experiencia" placeholderTextColor={C.muted} style={{ flex: 1, color: C.navy, fontSize: 13 }} /><Text style={{ color: C.muted, fontSize: 17 }}>☷</Text></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}><Label style={{ fontSize: 16 }}>Explora categorías</Label><Text style={{ color: C.pink, fontSize: 10, fontWeight: '700' }}>Ver todas  ›</Text></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 18 }}>{[['🍽️', 'Restaurantes', '#FFF0E9'], ['✦', 'Vida nocturna', '#F3EEFF'], ['♡', 'Belleza & Spa', '#FCECF1'], ['⚡', 'Experiencias', '#EAF4FF']].map(([icon, name, bg]) => <Pressable key={name} onPress={() => go('Negocio')} style={{ width: '48%', minHeight: 76, backgroundColor: C.white, borderRadius: 17, borderWidth: 1, borderColor: '#EEF0F5', padding: 11, justifyContent: 'center' }}><Text style={{ fontSize: 18, marginBottom: 4 }}>{icon}</Text><Text style={{ color: C.navy, fontWeight: '700', fontSize: 11 }}>{name}</Text></Pressable>)}</View>
      <Label style={{ fontSize: 16, marginBottom: 9 }}>Búsquedas populares</Label><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 18 }}>{['Tacos', 'Cortes prime', 'Faciales', 'Brunch', '2x1'].map((term) => <Pressable key={term} onPress={() => go('Negocio')} style={{ backgroundColor: C.pale, borderRadius: 15, paddingHorizontal: 11, paddingVertical: 8 }}><Text style={{ color: C.navy, fontSize: 10 }}>{term}</Text></Pressable>)}</View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}><Label style={{ fontSize: 16 }}>Recomendados cerca</Label><Text style={{ color: C.muted, fontSize: 10 }}>McAllen, TX  ⌄</Text></View>
      {[['Tacos Kissi Restaurant', 'Mexicana · Mariscos · 1.2 km', 'https://images.unsplash.com/photo-1551504734-5ee1c4a1479b?auto=format&fit=crop&w=200&h=200&q=80', '-20%'], ['The Glow Medspa', 'Belleza & Spa · 2.4 km', 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=200&h=200&q=80', '-25%'], ['Sonora Prime Grill', 'Cortes finos · 2.8 km', 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=200&h=200&q=80', '2x1']].map(([name, detail, image, offer]) => <Pressable key={name} onPress={() => go('Negocio')} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, borderRadius: 17, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: '#EEF0F5' }}><Image source={{ uri: image }} style={{ width: 56, height: 56, borderRadius: 14, backgroundColor: C.pale }} /><View style={{ flex: 1, marginLeft: 10 }}><Label style={{ fontSize: 12 }}>{name}</Label><Text style={{ color: C.muted, fontSize: 10, marginTop: 3 }}>{detail}</Text><Text style={{ color: C.green, fontSize: 9, marginTop: 4 }}>● Abierto ahora</Text></View><Text style={{ color: C.pink, backgroundColor: '#FFE0E5', borderRadius: 11, paddingHorizontal: 8, paddingVertical: 5, fontSize: 10, fontWeight: '800' }}>{offer}</Text></Pressable>)}
    </>;    if (screen === 'Negocio') return <>
      <Header title="Negocio" back={() => go('Inicio')} />
      <View style={{ height: 190, borderRadius: 20, overflow: 'hidden', backgroundColor: C.navy, marginBottom: 13 }}><Image source={{ uri: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1000&h=600&q=85' }} style={{ position: 'absolute', width: '100%', height: '100%' }} /><Text style={{ alignSelf: 'flex-start', color: C.white, backgroundColor: 'rgba(16,27,48,0.82)', borderRadius: 15, paddingHorizontal: 10, paddingVertical: 7, margin: 10, fontSize: 10, fontWeight: '700' }}>♨ Restaurante & Cortes Finos</Text><View style={{ flex: 1 }} /><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10 }}><Text style={{ color: C.navy, backgroundColor: C.white, borderRadius: 14, paddingHorizontal: 9, paddingVertical: 6, fontSize: 10 }}>★ 4.9  (340 reseñas)</Text><Text style={{ color: C.green, backgroundColor: C.white, borderRadius: 14, paddingHorizontal: 9, paddingVertical: 6, fontSize: 10 }}>● Abierto ahora</Text></View></View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><Label style={{ fontSize: 22 }}>Sonora Prime Grill <Text style={{ color: C.green }}>✓</Text></Label><Text style={{ color: C.muted, fontSize: 11, marginTop: 4 }}>⌖ Av. 10th Street, McAllen, TX</Text></View><View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.white, borderWidth: 1, borderColor: '#EEF0F5', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 22 }}>♕</Text></View></View>
      <Card style={{ marginTop: 12, padding: 14 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={{ color: C.white, backgroundColor: C.navy, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 5, fontSize: 9, fontWeight: '800' }}>♛ VIP EXCLUSIVO</Text><Text style={{ color: C.white, backgroundColor: C.pink, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 5, fontSize: 9, fontWeight: '800' }}>NUEVO</Text></View><Text style={{ color: C.green, marginTop: 9, fontSize: 10, fontWeight: '800' }}>↗ AHORRA $65 USD</Text><Label style={{ fontSize: 17, marginTop: 6 }}>2x1 en Todos los Cortes Prime + Cóctel de Bienvenida</Label><Text style={{ color: C.muted, fontSize: 11, lineHeight: 16, marginTop: 5 }}>Aplica en Ribeye Wagyu, Tomahawk y New York Prime. Incluye cóctel de bienvenida.</Text><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, paddingTop: 9, borderTopWidth: 1, borderTopColor: '#F0F2F8' }}><View><Text style={{ color: C.pink, fontSize: 9 }}>AHORRO ESTIMADO</Text><Text style={{ color: C.pink, fontSize: 13, fontWeight: '800' }}>$150 - $400 MXN</Text></View><Pressable onPress={() => go('Cupón QR')} style={{ backgroundColor: C.pale, borderRadius: 14, paddingHorizontal: 11, paddingVertical: 8 }}><Text style={{ color: C.pink, fontSize: 10, fontWeight: '700' }}>Ver Cupón  ›</Text></Pressable></View></Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginVertical: 2 }}>{[['♧', 'Llamar'], ['⌖', 'Llegar'], ['◎', 'Web'], ['▣', 'Instagram'], ['♡', 'Facebook']].map(([icon, title]) => <Pressable key={title} style={{ alignItems: 'center', paddingVertical: 5 }}><View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.white, borderWidth: 1, borderColor: '#EEF0F5', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.navy }}>{icon}</Text></View><Text style={{ color: C.muted, fontSize: 9, marginTop: 4 }}>{title}</Text></Pressable>)}</View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}><Label style={{ fontSize: 16 }}>Experiencia en video</Label><Text style={{ color: C.white, backgroundColor: C.pink, borderRadius: 9, paddingHorizontal: 6, paddingVertical: 3, fontSize: 9, fontWeight: '800', marginLeft: 7 }}>HD 4K</Text></View><Text style={{ color: C.muted, fontSize: 10, marginTop: 3 }}>Prueba el sabor antes de llegar</Text><View style={{ flexDirection: 'row', gap: 6, marginVertical: 9 }}>{['TikTok / Reels', 'YouTube', 'Galería Fotos'].map((tab, i) => <Text key={tab} style={{ color: i === 0 ? C.white : C.muted, backgroundColor: i === 0 ? C.navy : C.white, borderRadius: 13, paddingHorizontal: 10, paddingVertical: 6, fontSize: 9 }}>{tab}</Text>)}</View>
      <Pressable style={{ height: 220, borderRadius: 18, overflow: 'hidden', backgroundColor: C.navy, marginBottom: 12 }}><Image source={{ uri: 'https://images.unsplash.com/photo-1558030006-450675393462?auto=format&fit=crop&w=900&h=600&q=85' }} style={{ position: 'absolute', width: '100%', height: '100%' }} /><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.white, fontSize: 20 }}>▶</Text></View></View><Text style={{ color: C.white, fontSize: 10, fontWeight: '700', margin: 12 }}>@qponsvip_mcallen · Degustando el corte de oro 24k</Text></Pressable>
      <Card style={{ padding: 0, overflow: 'hidden' }}><View style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}><Text style={{ color: C.pink, marginRight: 9 }}>◷</Text><View style={{ flex: 1 }}><Label style={{ fontSize: 12 }}>Horarios de Servicio</Label><Text style={{ color: C.green, fontSize: 9, marginTop: 2 }}>Abierto ahora · 1:00 PM - 11:30 PM</Text></View><Text style={{ color: C.muted }}>⌃</Text></View><View style={{ height: 1, backgroundColor: '#EEF0F5' }} /><View style={{ padding: 12, paddingTop: 8 }}><Text style={{ color: C.muted, fontSize: 10, lineHeight: 17 }}>Lunes a Jueves:                         1:00 PM - 11:30 PM{'\n'}Viernes a Sábado:                        1:00 PM - 1:00 AM{'\n'}Domingo:                                  12:00 PM - 10:00 PM</Text></View></Card>
      {['Términos y Condiciones', 'Sucursales Participantes'].map((title, i) => <Card key={title} style={{ flexDirection: 'row', alignItems: 'center', padding: 12 }}><Text style={{ color: C.pink, marginRight: 9 }}>{i ? '▧' : 'ⓘ'}</Text><View style={{ flex: 1 }}><Label style={{ fontSize: 12 }}>{title}</Label><Text style={{ color: C.muted, fontSize: 9, marginTop: 2 }}>{i ? 'McAllen Uptown & Monterrey Valle' : 'Reglas de redención y exclusiones'}</Text></View><Text style={{ color: C.muted }}>⌄</Text></Card>)}
      <Label style={{ fontSize: 15, marginTop: 3, marginBottom: 8 }}>Ubicación y Llegada</Label><View style={{ height: 125, borderRadius: 18, overflow: 'hidden', backgroundColor: '#E5EFEA', marginBottom: 10, justifyContent: 'center', alignItems: 'center' }}><View style={{ position: 'absolute', width: '120%', height: 1, backgroundColor: '#B5D3C5', transform: [{ rotate: '-18deg' }] }} /><View style={{ position: 'absolute', width: '120%', height: 1, backgroundColor: '#B5D3C5', transform: [{ rotate: '28deg' }] }} /><View style={{ position: 'absolute', width: '100%', height: 1, backgroundColor: '#C2D6CB' }} /><Text style={{ fontSize: 28 }}>📍</Text><Text style={{ position: 'absolute', bottom: 8, left: 8, color: C.navy, backgroundColor: C.white, borderRadius: 12, padding: 7, fontSize: 9 }}>P  Estacionamiento con valet</Text><Text style={{ position: 'absolute', bottom: 8, right: 8, color: C.white, backgroundColor: C.navy, borderRadius: 12, padding: 7, fontSize: 9 }}>Abrir en Maps</Text></View>
    </>;    if (screen === 'Perfil') return <>
      <Header title="Mi perfil VIP" back={() => go('Inicio')} />
      <Card style={{ padding: 14 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}><Image source={{ uri: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80' }} style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.pale }} /><View style={{ flex: 1 }}><Label style={{ fontSize: 16 }}>Sofía Garza <Text style={{ color: C.green }}>✓</Text></Label><Text style={{ color: C.muted, fontSize: 12 }}>sofia.garza@lifestyle.com</Text><Text style={{ color: C.navy, fontSize: 11, fontWeight: '700', marginTop: 4 }}>● VIP BLACK  ·  QP-9428</Text></View><Pressable style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.navy }}>✎</Text></Pressable></View>
        <View style={{ backgroundColor: '#11182D', borderRadius: 19, padding: 18, marginTop: 14, overflow: 'hidden' }}><View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text style={{ color: C.white, fontSize: 18, fontWeight: '800' }}>QPONS <Text style={{ color: C.pink }}>VIP BLACK</Text></Text><Text style={{ color: '#D9C17A' }}>◉</Text></View><Text style={{ color: '#C9D3E6', fontSize: 10, marginTop: 3 }}>PRIVILEGE ACCESS PASS</Text><View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 22, alignItems: 'center' }}><View><Text style={{ color: '#C9D3E6', fontSize: 9 }}>MEMBRESÍA EXCLUSIVA</Text><Text style={{ color: C.white, fontSize: 19, letterSpacing: 4, marginTop: 5 }}>•••• 9428</Text></View><Text style={{ color: '#8FE0C1', backgroundColor: '#263650', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 5, fontSize: 10 }}>● Activa</Text></View><View style={{ height: 1, backgroundColor: '#34405A', marginVertical: 13 }} /><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><View><Text style={{ color: '#AAB4C8', fontSize: 9 }}>TITULAR</Text><Text style={{ color: C.white, fontSize: 12, fontWeight: '700', marginTop: 3 }}>Sofía Garza</Text></View><View><Text style={{ color: '#AAB4C8', fontSize: 9 }}>RENOVACIÓN</Text><Text style={{ color: C.white, fontSize: 12, fontWeight: '700', marginTop: 3 }}>11/2026</Text></View></View></View></Card>
      <View style={{ flexDirection: 'row', gap: 10 }}><Card style={{ flex: 1, padding: 13, marginBottom: 12 }}><Text style={{ color: C.muted, fontSize: 10 }}>AHORRO ESTE MES</Text><Label style={{ color: C.pink, marginTop: 7, fontSize: 17 }}>$2,450 MXN</Label><Text style={{ color: C.green, fontSize: 10, marginTop: 3 }}>↗ 34% más que el pasado</Text></Card><Card style={{ flex: 1, padding: 13, marginBottom: 12 }}><Text style={{ color: C.muted, fontSize: 10 }}>PASES REDIMIDOS</Text><Label style={{ marginTop: 7, fontSize: 17 }}>7 Canjes</Label><Text style={{ color: C.muted, fontSize: 10, marginTop: 3 }}>3 cupones disponibles</Text></Card></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 5 }}><Label style={{ fontSize: 16 }}>Cupones disponibles</Label><Text style={{ color: C.muted, fontSize: 11, marginLeft: 'auto' }}>{catalog.coupons.length} promociones</Text></View>
      <CustomerCouponList coupons={catalog.coupons} onOpen={openCoupon} isFavoriteCoupon={favorites.isFavoriteCoupon} onToggleCoupon={favorites.toggleCoupon} favoritesReady={favorites.ready} />
      <Card style={{ padding: 14 }}><View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 9 }}><Label>Ciudad predeterminada</Label><Text style={{ color: C.muted, fontSize: 9, marginLeft: 'auto' }}>Cambio instantáneo</Text></View><View style={{ flexDirection: 'row', gap: 5 }}>{['● McAllen, TX', 'Monterrey, NL', 'San Antonio'].map((city, i) => <Text key={city} style={{ flex: 1, textAlign: 'center', overflow: 'hidden', color: i === 0 ? C.white : C.muted, backgroundColor: i === 0 ? C.navy : C.pale, borderRadius: 14, paddingVertical: 8, fontSize: 9 }}>{city}</Text>)}</View></Card>
      <Card style={{ padding: 14 }}><View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 5 }}><Label>◷  Historial de canjes</Label><Text style={{ color: C.muted, fontSize: 9, marginLeft: 'auto' }}>Últimos 30 días</Text></View>{[['Sonora Prime Steakhouse', 'Ayer, 8:45 PM · McAllen Plaza', '-$620 MXN'], ['Moon Latte Specialty', '18 Nov, 10:54 AM', '-$120 MXN'], ['The Glow Medspa', '12 Nov, 4:00 PM', '-$950 MXN']].map(([name, detail, saved]) => <View key={name} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderTopWidth: 1, borderTopColor: '#F0F2F8' }}><View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center', marginRight: 9 }}><Text style={{ color: C.navy }}>✦</Text></View><View style={{ flex: 1 }}><Label style={{ fontSize: 11 }}>{name}</Label><Text style={{ color: C.muted, fontSize: 9, marginTop: 2 }}>{detail}</Text></View><Text style={{ color: C.green, fontWeight: '700', fontSize: 10 }}>{saved}</Text></View>)}</Card>
      <Card style={{ padding: 14 }}><Label>☷  Alertas & preferencias VIP</Label>{[['Ofertas relámpago (Flash Deals)', 'Avisos cuando hay descuentos de más del 40%'], ['Pases 2x1 en cenas & bares', 'Notificaciones en viernes y fines de semana']].map(([title, detail]) => <View key={title} style={{ flexDirection: 'row', alignItems: 'center', paddingTop: 12 }}><View style={{ flex: 1, paddingRight: 10 }}><Label style={{ fontSize: 11 }}>{title}</Label><Text style={{ color: C.muted, fontSize: 9, marginTop: 2 }}>{detail}</Text></View><View style={{ width: 34, height: 19, borderRadius: 10, backgroundColor: C.pink, padding: 2, alignItems: 'flex-end', justifyContent: 'center' }}><View style={{ width: 15, height: 15, borderRadius: 8, backgroundColor: C.white }} /></View></View>)}</Card>
      <Card style={{ flexDirection: 'row', alignItems: 'center', padding: 13 }}><View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', marginRight: 10 }}><Text style={{ color: C.white }}>●</Text></View><View style={{ flex: 1 }}><Label style={{ fontSize: 12 }}>Concierge VIP</Label><Text style={{ color: C.muted, fontSize: 10 }}>Soporte prioritario 24/7 vía WhatsApp</Text></View><Pressable style={{ backgroundColor: C.green, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 7 }}><Text style={{ color: C.white, fontSize: 10, fontWeight: '700' }}>▣ Chatear</Text></Pressable></Card>
      <Text style={{ color: C.muted, textAlign: 'center', backgroundColor: C.pale, borderRadius: 18, padding: 10, fontSize: 10, marginTop: 3 }}>ⓘ  Términos y Privacidad del Privilege Club</Text><Button onPress={() => go('Acceso')} style={{ backgroundColor: C.white, borderWidth: 1, borderColor: '#F0D7DE' }}><Text style={{ color: C.pink }}>↪  Cerrar sesión</Text></Button><Text style={{ color: C.muted, textAlign: 'center', fontSize: 9, marginTop: 9 }}>QPONS VIP v4.8.2  ·  McAllen & Border Region</Text>
    </>;
    if (screen === 'Cupón QR (demo anterior)') return <>
      <Header title="Tu cupón VIP" back={() => go('Negocio')} />
      <Text style={{ alignSelf: 'center', color: C.green, backgroundColor: '#E9F8F1', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7, fontSize: 10, fontWeight: '800', marginBottom: 12 }}>● VÁLIDO EN SUCURSAL HOY  ·  ◷ 14:56 min</Text>
      <Card style={{ padding: 0, overflow: 'hidden' }}><View style={{ height: 112, backgroundColor: C.navy, padding: 12, justifyContent: 'space-between' }}><Image source={{ uri: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&h=360&q=80' }} style={{ position: 'absolute', width: '100%', height: '100%' }} /><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: C.pink, backgroundColor: C.white, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, fontSize: 9, fontWeight: '800' }}>♧ VIP CONCIERGE</Text><Text style={{ color: C.white, backgroundColor: C.pink, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4, fontSize: 9, fontWeight: '800' }}>2x1 CORTES</Text></View><View><Text style={{ color: C.white, fontSize: 15, fontWeight: '800' }}>🥩 Sonora Prime Grill</Text><Text style={{ color: C.white, fontSize: 10 }}>Zona Rosa & Polanco · Mesa Reservada</Text></View></View><View style={{ padding: 14 }}><Text style={{ color: C.pink, fontSize: 9, fontWeight: '800' }}>BENEFICIO EXCLUSIVO MIEMBROS</Text><Label style={{ fontSize: 16, marginTop: 5 }}>2x1 en Todos los Cortes Prime + Cóctel de Bienvenida</Label><Text style={{ color: C.muted, fontSize: 10, lineHeight: 15, marginTop: 5 }}>Aplica en cortes New York, Rib Eye y Tomahawk. Incluye mixología de autor de cortesía para comensal VIP registrado.</Text><View style={{ height: 1, borderStyle: 'dashed', borderWidth: 1, borderColor: '#F5BFCB', marginVertical: 15 }} /><View style={{ alignSelf: 'center', width: 164, height: 164, backgroundColor: C.white, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', padding: 8 }}>{['11111111111','10001010101','10111010111','10111010001','10001011101','11111110101','00010001000','11010111101','00101100110','11101010111','10110001101'].map((row, r) => Array.from(row).map((cell, c) => <View key={r + '-' + c} style={{ width: 10, height: 10, margin: 2, backgroundColor: cell === '1' ? C.navy : C.white }} />))}<View style={{ position: 'absolute', width: 24, height: 24, borderRadius: 12, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.white, fontSize: 11, fontWeight: '800' }}>Q</Text></View></View><Text style={{ textAlign: 'center', color: C.navy, letterSpacing: 2, fontSize: 16, marginTop: 6 }}>▮▮▏▮▮▮▏▮▮▏▮▮▮</Text><View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.pale, padding: 10, borderRadius: 9, marginTop: 11 }}><View style={{ flex: 1 }}><Text style={{ color: C.muted, fontSize: 9 }}>CÓDIGO DE VALIDACIÓN</Text><Text style={{ color: C.navy, fontWeight: '800', letterSpacing: 1, marginTop: 2 }}>QPONS-VIP-8894-SPG</Text></View><Pressable style={{ backgroundColor: C.white, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 6 }}><Text style={{ color: C.navy, fontSize: 10 }}>▢ Copiar</Text></Pressable></View><View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}><Text style={{ color: C.muted, fontSize: 9 }}>Tiempo de canje</Text><Text style={{ color: C.pink, fontSize: 9, fontWeight: '700' }}>Expira en breve</Text></View><View style={{ height: 4, backgroundColor: C.pale, borderRadius: 2, marginTop: 4 }}><View style={{ width: '72%', height: 4, backgroundColor: C.pink, borderRadius: 2 }} /></View></View></Card>
      <Card style={{ padding: 14 }}><Label style={{ fontSize: 13 }}>🟢  Pasos para canjear en caja</Label>{['Muestra este código digital o QR al mesero al solicitar la cuenta.', 'El personal del restaurante escaneará tu credencial o ingresará el pin de 4 dígitos en la terminal POS.', '¡Listo! Se descontará el segundo corte y se bonificará el cóctel automáticamente.'].map((step, i) => <View key={step} style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 10 }}><Text style={{ color: C.navy, backgroundColor: C.pale, borderRadius: 12, width: 22, height: 22, textAlign: 'center', paddingTop: 3, fontSize: 10, fontWeight: '800', marginRight: 8 }}>{i + 1}</Text><Text style={{ color: C.muted, flex: 1, fontSize: 10, lineHeight: 15 }}>{step}</Text></View>)}</Card>
      <Card style={{ flexDirection: 'row', alignItems: 'center', padding: 13 }}><Text style={{ flex: 1, color: C.navy, fontWeight: '700', fontSize: 11 }}>Ver términos y condiciones del cupón</Text><Text style={{ color: C.muted }}>⌄</Text></Card><Text style={{ color: C.pink, textAlign: 'center', fontSize: 10, marginBottom: 5 }}>♧  ¿Problemas al canjear? Toca aquí para asistencia</Text>
    </>;    if (screen === 'Recuperar') return <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}><Pressable onPress={() => go('Acceso')} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.navy, fontSize: 21 }}>‹</Text></Pressable><Text style={{ color: C.navy, backgroundColor: '#FFE0E5', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 7, fontSize: 12 }}>● QPONS VIP CLUB</Text><Pressable style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.navy, fontSize: 15, fontWeight: '700' }}>?</Text></Pressable></View>
      <View style={{ alignItems: 'center', marginBottom: 18 }}><View style={{ width: 66, height: 66, borderRadius: 33, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}><Text style={{ color: C.white, fontSize: 30 }}>◴</Text></View><Text style={{ color: C.pink, backgroundColor: '#FFE0E5', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, fontSize: 11 }}>♙ SEGURIDAD DE CUENTA</Text><Text style={{ color: C.navy, fontSize: 25, fontWeight: '800', marginTop: 8 }}>Recuperar Contraseña</Text><Text style={{ color: C.muted, textAlign: 'center', fontSize: 12, lineHeight: 18, marginTop: 5 }}>Te ayudaremos a restablecer tu acceso VIP para que no te pierdas ninguna promoción exclusiva.</Text></View>
      <View style={{ flexDirection: 'row', backgroundColor: C.pale, borderRadius: 24, padding: 4, marginBottom: 14 }}><Pressable style={{ flex: 1, backgroundColor: C.navy, borderRadius: 20, paddingVertical: 9 }}><Text style={{ color: C.white, textAlign: 'center', fontSize: 11, fontWeight: '700' }}>✉  Por Correo</Text></Pressable><Pressable style={{ flex: 1, borderRadius: 20, paddingVertical: 9 }}><Text style={{ color: C.muted, textAlign: 'center', fontSize: 11 }}>▯  Vía SMS VIP</Text></Pressable></View>
      <Card style={{ padding: 13, marginBottom: 10 }}><Field label="♧  Correo o número de teléfono" value="rodrigo.vip@lifestyle.com" /><Text style={{ color: C.muted, fontSize: 10, marginTop: 8, marginLeft: 3 }}>Enviaremos un token digital de alta prioridad de 6 dígitos.</Text></Card>
      <Card style={{ padding: 13, marginBottom: 10 }}><Field label="♙  Nueva Contraseña" placeholder="Crea una clave segura" secureTextEntry /><Field label="♙  Confirmar Nueva Contraseña" placeholder="Repite la contraseña" secureTextEntry /><View style={{ backgroundColor: C.pale, borderRadius: 25, padding: 12, marginTop: 14 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}><Text style={{ color: C.muted, fontSize: 10, fontWeight: '800' }}>SEGURIDAD DEL CÓDIGO</Text><Text style={{ color: '#B4232B', backgroundColor: '#FFE0E5', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, fontSize: 9, fontWeight: '700' }}>Incompleta</Text></View>{['Mínimo 8 caracteres', 'Al menos un número (0-9)', 'Un símbolo especial (!@#$&*)', 'Ambas contraseñas coinciden'].map((rule) => <Text key={rule} style={{ color: C.muted, fontSize: 10, marginTop: 5 }}>◯  {rule}</Text>)}</View></Card>
      <Card style={{ backgroundColor: C.pale, padding: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 11 }}><View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center', marginRight: 9 }}><Text style={{ color: C.white }}>◆</Text></View><View><Label style={{ fontSize: 11 }}>Protección de Cupones VIP Activa</Label><Text style={{ color: C.muted, fontSize: 10, marginTop: 2 }}>Tus 142 pases y sellos se conservarán intactos.</Text></View></Card>
      <Button onPress={() => go('Acceso')} style={{ marginTop: 1, paddingVertical: 14 }}>⊙  Actualizar Contraseña</Button>
      <Text onPress={() => go('Acceso')} style={{ color: C.pink, textAlign: 'center', marginTop: 13, fontSize: 13, fontWeight: '600' }}>← Regresar al inicio de sesión</Text>
      <Text style={{ color: C.muted, textAlign: 'center', marginTop: 20, fontSize: 10 }}>♧  ¿Problemas con tu token?  <Text style={{ color: C.navy, textDecorationLine: 'underline' }}>Contactar Concierge VIP</Text></Text>
    </>;    if (screen === 'Crear cuenta') return <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}><Pressable onPress={() => go('Acceso')} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.navy, fontSize: 21 }}>‹</Text></Pressable><Text style={{ color: C.navy, backgroundColor: '#FFE0E5', borderRadius: 18, paddingHorizontal: 13, paddingVertical: 7, fontSize: 11 }}>● QPONS VIP CLUB</Text><View style={{ width: 38 }} /></View>
      <View style={{ alignItems: 'center', marginBottom: 18 }}><View style={{ width: 58, height: 58, borderRadius: 29, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.white, fontSize: 27 }}>♙</Text></View><Text style={{ color: C.pink, backgroundColor: '#FFE0E5', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, fontSize: 10, marginTop: 12 }}>MEMBRESÍA EXCLUSIVA</Text><Text style={{ color: C.navy, fontSize: 25, fontWeight: '800', marginTop: 8 }}>Crea tu cuenta VIP</Text><Text style={{ color: C.muted, textAlign: 'center', fontSize: 12, lineHeight: 18, marginTop: 5 }}>Únete a QPONS VIP y disfruta promociones y experiencias exclusivas en McAllen y el Valle.</Text></View>
      <Card style={{ padding: 14 }}><Field label="Nombre completo" placeholder="Como aparece en tu identificación" /><Field label="Correo electrónico" placeholder="tucorreo@ejemplo.com" /><Field label="Teléfono móvil" placeholder="+1 (956) 000-0000" /><Field label="Crear contraseña" placeholder="Mínimo 8 caracteres" secureTextEntry /><Field label="Confirmar contraseña" placeholder="Repite tu contraseña" secureTextEntry /><Text style={{ color: C.muted, fontSize: 10, lineHeight: 15, marginTop: 12 }}>Al crear tu cuenta, aceptas los términos de servicio y la política de privacidad de QPONS VIP.</Text></Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.pale, borderRadius: 16, padding: 12, marginBottom: 5 }}><Text style={{ color: C.green, marginRight: 8 }}>✓</Text><Text style={{ flex: 1, color: C.muted, fontSize: 10 }}>Tus datos y cupones estarán protegidos con seguridad VIP.</Text></View>
      <Button onPress={() => go('Verificar')} style={{ marginTop: 12 }}>Crear mi cuenta VIP  →</Button>
      <Text style={{ color: C.muted, textAlign: 'center', fontSize: 10, marginVertical: 13 }}>──────  O CREA TU CUENTA CON  ──────</Text>
      <View style={{ flexDirection: 'row', gap: 9 }}><Button secondary style={{ flex: 1, marginTop: 0 }}>G  Google</Button><Button secondary style={{ flex: 1, marginTop: 0 }}>f  Facebook</Button></View>
      <Text onPress={() => go('Acceso')} style={{ color: C.pink, textAlign: 'center', marginTop: 14, fontSize: 12, fontWeight: '600' }}>¿Ya eres miembro? Inicia sesión</Text>
    </>;    return <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}><Pressable onPress={() => go('Acceso')} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.navy, fontSize: 22 }}>‹</Text></Pressable><Text style={{ color: C.navy, backgroundColor: '#FFE0E5', borderRadius: 18, paddingHorizontal: 13, paddingVertical: 7, fontSize: 11, fontWeight: '700' }}>● ACCESO SEGURO VIP</Text><View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.navy, fontWeight: '700' }}>?</Text></View></View>
      <View style={{ alignItems: 'center', marginTop: 12 }}><View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: C.white, borderWidth: 4, borderColor: C.pale, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.pink, fontSize: 34 }}>♢</Text></View><Text style={{ color: C.white, backgroundColor: C.navy, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4, fontSize: 9, marginTop: -3 }}>QPONS KEY</Text><Text style={{ color: C.navy, fontSize: 26, fontWeight: '800', marginTop: 12 }}>Verifica tu cuenta</Text><Text style={{ color: C.muted, textAlign: 'center', fontSize: 12, lineHeight: 18, marginTop: 6 }}>Ingresa el código de 4 dígitos que enviamos a tu teléfono o correo:</Text><Text style={{ color: C.navy, fontWeight: '700', marginTop: 5 }}>+1 (956) •••-4821</Text><Text style={{ color: C.muted, fontSize: 11, marginTop: 3 }}>rodrigo.vip@lifestyle.com</Text><Text style={{ color: C.pink, marginTop: 9, fontSize: 11 }}>Editar correo o teléfono  ✎</Text></View>
      <View style={{ flexDirection: 'row', gap: 9, justifyContent: 'center', marginTop: 20, marginBottom: 14 }}>{[1, 2, 3, 4].map((digit, i) => <View key={digit} style={{ width: 58, height: 60, borderRadius: 16, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', borderWidth: i === 2 ? 1 : 0, borderColor: C.pale, shadowColor: C.navy, shadowOpacity: 0.06, shadowRadius: 5, elevation: 2 }}><TextInput keyboardType="number-pad" maxLength={1} placeholder={i === 3 ? '•' : ''} placeholderTextColor="#E8B6C0" style={{ color: C.navy, fontSize: 25, fontWeight: '800', textAlign: 'center', width: '100%', height: '100%' }} /></View>)}</View>
      <Text style={{ alignSelf: 'center', color: C.navy, backgroundColor: C.pale, borderRadius: 16, paddingHorizontal: 13, paddingVertical: 7, fontSize: 10 }}>◷  Reenviar código en <Text style={{ fontWeight: '800' }}>00:40</Text></Text>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 13 }}><Text style={{ color: C.muted, fontSize: 10 }}>▤ Reenviar SMS</Text><Text style={{ color: '#F0A9B7' }}>•</Text><Text style={{ color: C.green, fontSize: 10 }}>✉ Reenviar correo</Text></View>
      <Button onPress={() => go('Inicio')} style={{ width: '100%', marginTop: 24, paddingVertical: 15 }}>Confirmar y Entrar  →</Button>
      <View style={{ backgroundColor: C.pale, borderRadius: 24, padding: 10, marginTop: 20 }}>{[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['◷', '0', '⌫']].map((row, r) => <View key={r} style={{ flexDirection: 'row', gap: 7, marginBottom: r === 3 ? 0 : 7 }}>{row.map((key) => <Pressable key={key} style={{ flex: 1, height: 43, borderRadius: 14, backgroundColor: key === '0' ? C.white : 'transparent', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.navy, fontSize: 18, fontWeight: '700' }}>{key}</Text></Pressable>)}</View>)}</View>
      <Text style={{ color: C.muted, textAlign: 'center', marginTop: 18, fontSize: 10 }}>♙  Encriptación TLS 256-bit protegida por QPONS Privilege</Text>
    </>;
  };
  return <SafeAreaView style={{ flex: 1, backgroundColor: screenBackgroundColor }}>
    <StatusBar style="dark" />
    {showDesktopHeader ? <DesktopHeader screen={screen} onNavigate={navigateDesktop} location={activeCustomerLocation} cities={catalog.cities} onLocationChange={setCustomerLocation} palette={businessProfilePalette} /> : null}
    <ScrollView style={{ flex: 1, backgroundColor: screenBackgroundColor }} contentContainerStyle={{ backgroundColor: screenBackgroundColor, paddingHorizontal: isDesktop && screen === 'DetalleNegocio' ? 0 : isDesktop ? 32 : 16, paddingTop: showDesktopHeader ? 0 : isDesktop ? 28 : 16, paddingBottom: isDesktopExperience ? 0 : 24, alignItems: 'center' }} keyboardShouldPersistTaps="handled">
      <View style={{ width: '100%', maxWidth: contentMaxWidth }}>{content()}</View>
      {isDesktopExperience ? <View style={{ width: '100%', backgroundColor: screenBackgroundColor, paddingTop: 44, paddingBottom: 24 }}><DesktopFooter palette={businessProfilePalette} /></View> : null}
    </ScrollView>
    {isDesktop && authReady ? <DesktopMemberGate visible={memberGateVisible || (['Perfil', 'Favoritos'].includes(screen) && !customerSession)} onClose={() => { setMemberGateVisible(false); if (['Perfil', 'Favoritos'].includes(screen) && !customerSession) go('Inicio'); }} onAuthenticated={(session, accountType) => { setMemberGateVisible(false); if (accountType === 'business') finishBusinessAuthentication(session); else { updateCustomerSession(session); if (memberGateIntent === 'favorites' || screen === 'Favoritos') go('Favoritos'); else if (memberGateIntent === 'profile') go('Perfil'); } }} /> : null}
    {!isDesktop && authReady && !['Recuperar', 'Crear cuenta', 'Verificar', 'Acceso', 'AccesoNegocio', 'PanelNegocio', 'Escanear QR'].includes(screen) && <View style={{ width: '100%', alignItems: 'center', paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8, backgroundColor: C.bg }}>
      <View style={{ width: '100%', maxWidth: contentMaxWidth, backgroundColor: C.navy, borderRadius: 30, paddingHorizontal: 8, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', shadowColor: '#101B30', shadowOpacity: 0.18, shadowRadius: 12, elevation: 8 }}>
        {[
          { icon: '\u25a6', label: 'Cat\u00e1logo', target: 'Inicio', active: screen === 'Inicio' },
          { icon: '\u2315', label: 'Explorar', target: 'Buscar', active: screen === 'Buscar' },
        ].map(({ icon, label, target, active }) => <Pressable key={label} onPress={() => go(target)} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }} style={{ flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingVertical: 3 }}><Text style={{ color: active ? C.white : '#D4DCEC', fontSize: 17, lineHeight: 19 }}>{icon}</Text><Text style={{ color: active ? C.white : '#D4DCEC', fontSize: 9, fontWeight: active ? '700' : '600', marginTop: 1 }}>{label}</Text></Pressable>)}
        <Pressable onPress={() => go('Escanear QR')} accessibilityRole="button" accessibilityLabel={'Escanear c\u00f3digo QR'} style={{ width: 56, height: 56, borderRadius: 20, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', marginHorizontal: 3, marginTop: -17, shadowColor: C.navy, shadowOpacity: 0.2, shadowRadius: 8, elevation: 5 }}>
          <View style={{ width: 27, height: 27, flexDirection: 'row', flexWrap: 'wrap', gap: 1 }}>
            {['1110111', '1010101', '1110111', '0001000', '1110101', '1010010', '1110111'].flatMap((row, rowIndex) => row.split('').map((module, columnIndex) => <View key={`${rowIndex}-${columnIndex}`} style={{ width: 3, height: 3, backgroundColor: module === '1' ? C.navy : 'transparent' }} />))}
          </View>
          <Text style={{ color: C.navy, fontSize: 7, fontWeight: '700', marginTop: 2 }}>Escanear</Text>
        </Pressable>
        {[
          { icon: '\u2661', label: 'Favoritos', target: 'Favoritos', active: screen === 'Favoritos' },
          { icon: '\u25a7', label: 'Perfil', target: 'Perfil', active: screen === 'Perfil' },
        ].map(({ icon, label, target, active }) => <Pressable key={label} onPress={() => ['Perfil', 'Favoritos'].includes(target) ? openCustomerDestination(target) : go(target)} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }} style={{ flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingVertical: 3 }}><Text style={{ color: active ? C.white : '#D4DCEC', fontSize: 17, lineHeight: 19 }}>{icon}</Text><Text style={{ color: active ? C.white : '#D4DCEC', fontSize: 9, fontWeight: active ? '700' : '600', marginTop: 1 }}>{label}</Text></Pressable>)}
      </View>
    </View>}
    {logoutConfirmation ? <View accessibilityViewIsModal style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 1000, elevation: 1000, backgroundColor: 'rgba(16,27,48,0.58)', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <View style={{ width: '100%', maxWidth: 440, backgroundColor: C.white, borderRadius: 24, padding: 24, borderWidth: 1, borderColor: '#E8ECF5', shadowColor: C.navy, shadowOpacity: 0.2, shadowRadius: 20, elevation: 12 }}>
        <Text style={{ color: C.navy, fontSize: 20, fontWeight: '800' }}>¿Seguro que quieres cerrar sesión?</Text>
        <Text style={{ color: C.muted, fontSize: 14, lineHeight: 21, marginTop: 10 }}>Puedes volver a iniciar sesión cuando quieras.</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 20 }}>
          <Button secondary onPress={() => setLogoutConfirmation(null)} style={{ flex: 1, marginTop: 0, paddingHorizontal: 10 }}>No, continuar</Button>
          <Button onPress={confirmLogout} style={{ flex: 1, marginTop: 0, paddingHorizontal: 10 }}>Sí, cerrar sesión</Button>
        </View>
      </View>
    </View> : null}
  </SafeAreaView>;
}

export default App;
