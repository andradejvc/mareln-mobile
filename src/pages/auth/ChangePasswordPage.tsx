import React, { useState } from 'react';
import { Alert, StyleSheet } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { AuthShell } from '@/components/auth/AuthShell';
import { InputField } from '@/components/shared/InputField';
import { PrimaryButton } from '@/components/shared/PrimaryButton';
import { useApp } from '@/contexts/AppContext';
import { typography } from '@/theme';

export default function ChangePasswordPage() {
  const router = useRouter();
  const { changePassword, signOut, theme } = useApp();
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!currentPassword || !password || !confirm) {
      Alert.alert('Confira os dados', 'Preencha todos os campos.');
      return;
    }
    if (password.length < 8) {
      Alert.alert('Confira a senha', 'A nova senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (password !== confirm) {
      Alert.alert('Confira a senha', 'A confirmação precisa ser igual à nova senha.');
      return;
    }

    try {
      setSaving(true);
      await changePassword(currentPassword, password);
      await signOut();
      Alert.alert('Senha alterada', 'Entre novamente usando sua nova senha.', [
        { text: 'Ir para login', onPress: () => router.replace('/login' as any) },
      ]);
    } catch (error) {
      Alert.alert('Não foi possível alterar a senha', error instanceof Error ? error.message : 'Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthShell title="Alterar senha" subtitle="Confirme sua senha atual e escolha uma nova.">
      <InputField
        label="Senha atual"
        value={currentPassword}
        onChangeText={setCurrentPassword}
        secureTextEntry
        placeholder="Digite sua senha atual"
      />

      <InputField
        label="Nova senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="Mínimo de 8 caracteres"
      />

      <InputField
        label="Confirmar nova senha"
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        placeholder="Repita a nova senha"
      />

      <PrimaryButton title="Salvar nova senha" onPress={handleSave} loading={saving} />

      <Link href="/configurar-conta" style={[styles.backLink, { color: theme.primary }]}>
        Voltar para configurações
      </Link>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  backLink: {
    textAlign: 'center',
    fontWeight: typography.fontWeight.heavy,
  },
});
