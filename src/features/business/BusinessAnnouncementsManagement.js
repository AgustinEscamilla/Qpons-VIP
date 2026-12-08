import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Button, Card, Field, Label } from '../../shared/components/UI.js';
import { ConfirmationDialog } from '../../shared/components/ConfirmationDialog.js';
import { getMediaUrl } from '../../services/api/client.js';
import { colors as C } from '../../shared/theme/colors.js';

function localToday() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function displayDate(value) {
  return value ? new Date(`${String(value).slice(0, 10)}T12:00:00`).toLocaleDateString('es-MX') : 'Sin fecha';
}

const emptyForm = () => ({ title: '', content: '', imageUrl: '', publishDate: localToday(), expiresAt: '' });

export function BusinessAnnouncementsManagement({ announcements = [], onCreate, onUpdate, onDelete, onUploadImage }) {
  const [form, setForm] = React.useState(emptyForm);
  const [editingId, setEditingId] = React.useState(null);
  const [formOpen, setFormOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [feedback, setFeedback] = React.useState('');
  const [feedbackError, setFeedbackError] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState(null);
  const [deleting, setDeleting] = React.useState(false);

  function startNew() {
    setForm(emptyForm());
    setEditingId(null);
    setFeedback('');
    setFormOpen(true);
  }

  function startEdit(announcement) {
    setForm({
      title: announcement.title || '',
      content: announcement.content || '',
      imageUrl: announcement.imageUrl || '',
      publishDate: String(announcement.publishDate || localToday()).slice(0, 10),
      expiresAt: String(announcement.expiresAt || '').slice(0, 10),
    });
    setEditingId(announcement.id);
    setFeedback('');
    setFormOpen(true);
  }

  function cancelForm() {
    setForm(emptyForm());
    setEditingId(null);
    setFormOpen(false);
    setFeedback('');
  }

  async function chooseImage() {
    setUploading(true);
    setFeedback('');
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [16, 9], quality: 0.82 });
      const asset = result.assets?.[0];
      if (result.canceled || !asset) return;
      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) throw new Error('La imagen debe pesar máximo 5 MB.');
      const uploaded = await onUploadImage(asset);
      setForm((current) => ({ ...current, imageUrl: uploaded.imageUrl || '' }));
      setFeedback('Imagen cargada. Guarda el aviso para conservarla.');
      setFeedbackError(false);
    } catch (error) {
      setFeedback(error.message || 'No se pudo cargar la imagen.');
      setFeedbackError(true);
    } finally {
      setUploading(false);
    }
  }

  async function save(status) {
    if (saving || uploading) return;
    if (form.title.trim().length < 2 || form.content.trim().length < 2) {
      setFeedback('Escribe un título y una descripción para el aviso.');
      setFeedbackError(true);
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.publishDate)) {
      setFeedback('Escribe la fecha de publicación como AAAA-MM-DD.');
      setFeedbackError(true);
      return;
    }
    if (form.expiresAt && (!/^\d{4}-\d{2}-\d{2}$/.test(form.expiresAt) || form.expiresAt < form.publishDate)) {
      setFeedback('La fecha de expiración debe ser válida y no anterior a la publicación.');
      setFeedbackError(true);
      return;
    }

    setSaving(true);
    setFeedback('');
    try {
      const payload = { ...form, title: form.title.trim(), content: form.content.trim(), imageUrl: form.imageUrl || null, expiresAt: form.expiresAt || null, status };
      if (editingId) await onUpdate(editingId, payload);
      else await onCreate(payload);
      setFeedbackError(false);
      setFeedback(status === 'published' ? 'Aviso publicado correctamente.' : 'Borrador guardado correctamente.');
      setForm(emptyForm());
      setEditingId(null);
      setFormOpen(false);
    } catch (error) {
      setFeedback(error.message || 'No se pudo guardar el aviso.');
      setFeedbackError(true);
    } finally {
      setSaving(false);
    }
  }

  async function togglePublication(announcement) {
    setFeedback('');
    try {
      const status = announcement.status === 'published' ? 'draft' : 'published';
      await onUpdate(announcement.id, { status });
      setFeedback(status === 'published' ? 'Aviso publicado correctamente.' : 'Aviso guardado como borrador.');
      setFeedbackError(false);
    } catch (error) {
      setFeedback(error.message || 'No se pudo cambiar el estado del aviso.');
      setFeedbackError(true);
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await onDelete(deleteTarget.id);
      setFeedback(`El aviso “${deleteTarget.title}” se eliminó correctamente.`);
      setFeedbackError(false);
      setDeleteTarget(null);
      if (editingId === deleteTarget.id) cancelForm();
    } catch (error) {
      setFeedback(error.message || 'No se pudo eliminar el aviso.');
      setFeedbackError(true);
    } finally {
      setDeleting(false);
    }
  }

  return <View>
    <Card style={{ padding: 16 }}>
      <Label style={{ fontSize: 16 }}>Avisos de tu negocio</Label>
      <Text style={{ color: C.muted, fontSize: 11, lineHeight: 17, marginTop: 5 }}>Publica comunicados que aparecerán en el bloque Avisos de tu perfil cuando estén vigentes.</Text>
      {!formOpen ? <Button onPress={startNew}>Crear nuevo aviso</Button> : <View style={{ marginTop: 12 }}>
        <Label style={{ fontSize: 14 }}>{editingId ? 'Editar aviso' : 'Nuevo aviso'}</Label>
        <Field label="Título del aviso *" value={form.title} onChangeText={(title) => setForm((current) => ({ ...current, title }))} placeholder="Ej. Horario especial este fin de semana" maxLength={120} />
        <Field label="Descripción o contenido *" value={form.content} onChangeText={(content) => setForm((current) => ({ ...current, content }))} placeholder="Escribe el comunicado para tus clientes" maxLength={2000} multiline />
        <Field label="Fecha de publicación (AAAA-MM-DD) *" value={form.publishDate} onChangeText={(publishDate) => setForm((current) => ({ ...current, publishDate }))} placeholder="2026-12-08" maxLength={10} />
        <Field label="Fecha de expiración (opcional, AAAA-MM-DD)" value={form.expiresAt} onChangeText={(expiresAt) => setForm((current) => ({ ...current, expiresAt }))} placeholder="2026-12-31" maxLength={10} />
        <Label style={{ fontSize: 12, marginTop: 10 }}>Imagen (opcional)</Label>
        {form.imageUrl ? <Image source={{ uri: getMediaUrl(form.imageUrl) }} resizeMode="cover" accessibilityLabel="Imagen del aviso" style={{ width: '100%', height: 150, borderRadius: 14, marginTop: 7, backgroundColor: C.pale }} /> : null}
        <Button secondary disabled={uploading || saving} onPress={chooseImage}>{uploading ? 'Subiendo imagen…' : form.imageUrl ? 'Cambiar imagen' : 'Agregar imagen'}</Button>
        {feedback ? <Text accessibilityLiveRegion="polite" style={{ color: feedbackError ? C.pink : C.green, fontSize: 11, marginTop: 9 }}>{feedback}</Text> : null}
        <Button disabled={saving || uploading} onPress={() => save('draft')}>{saving ? 'Guardando…' : 'Guardar borrador'}</Button>
        <Button disabled={saving || uploading} onPress={() => save('published')}>{saving ? 'Guardando…' : 'Publicar aviso'}</Button>
        <Button secondary disabled={saving || uploading} onPress={cancelForm}>Cancelar</Button>
      </View>}
    </Card>

    {feedback && !formOpen ? <Card style={{ backgroundColor: feedbackError ? '#FFF7F8' : '#EAF8F2' }}><Text accessibilityLiveRegion="polite" style={{ color: feedbackError ? C.pink : C.green, fontSize: 11, fontWeight: '700' }}>{feedback}</Text></Card> : null}
    <Label style={{ fontSize: 15, marginBottom: 8 }}>Avisos registrados ({announcements.length})</Label>
    {!announcements.length ? <Card><Text style={{ color: C.muted, fontSize: 12, lineHeight: 18 }}>Todavía no tienes avisos. Crea uno para informar a tus clientes sobre novedades y comunicados.</Text></Card> : announcements.map((announcement) => <Card key={announcement.id} style={{ padding: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}><Label style={{ fontSize: 14 }}>{announcement.title}</Label><Text style={{ color: announcement.status === 'published' ? C.green : C.muted, fontSize: 10, fontWeight: '800', marginTop: 5 }}>{announcement.status === 'published' ? 'PUBLICADO' : 'BORRADOR'}</Text></View>
        <Text style={{ color: C.muted, fontSize: 10 }}>{displayDate(announcement.publishDate)}</Text>
      </View>
      {announcement.imageUrl ? <Image source={{ uri: getMediaUrl(announcement.imageUrl) }} resizeMode="cover" accessibilityLabel={`Imagen del aviso: ${announcement.title}`} style={{ width: '100%', height: 140, borderRadius: 12, marginTop: 9, backgroundColor: C.pale }} /> : null}
      <Text numberOfLines={4} style={{ color: C.muted, fontSize: 11, lineHeight: 17, marginTop: 8 }}>{announcement.content}</Text>
      {announcement.expiresAt ? <Text style={{ color: C.muted, fontSize: 10, marginTop: 5 }}>Expira: {displayDate(announcement.expiresAt)}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 7 }}>
        <Pressable onPress={() => startEdit(announcement)} accessibilityRole="button" style={{ paddingVertical: 9, paddingHorizontal: 10, marginRight: 5 }}><Text style={{ color: C.navy, fontSize: 10, fontWeight: '800' }}>Editar</Text></Pressable>
        <Pressable onPress={() => togglePublication(announcement)} accessibilityRole="button" style={{ paddingVertical: 9, paddingHorizontal: 10, marginRight: 5 }}><Text style={{ color: C.pink, fontSize: 10, fontWeight: '800' }}>{announcement.status === 'published' ? 'Despublicar' : 'Publicar'}</Text></Pressable>
        <Pressable onPress={() => setDeleteTarget(announcement)} accessibilityRole="button" style={{ paddingVertical: 9, paddingHorizontal: 10 }}><Text style={{ color: C.pink, fontSize: 10, fontWeight: '800' }}>Eliminar</Text></Pressable>
      </View>
    </Card>)}
    <ConfirmationDialog visible={Boolean(deleteTarget)} title="¿Eliminar este aviso?" message="El aviso dejará de aparecer en el perfil público del negocio." busy={deleting} onCancel={() => { if (!deleting) setDeleteTarget(null); }} onConfirm={confirmDelete} />
  </View>;
}
