// Tela de recuperação e redefinição de senha
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { AuthShell } from '@/components/auth/AuthShell';
import { InputField } from '@/components/shared/InputField';
import { PrimaryButton } from '@/components/shared/PrimaryButton';
import { useApp } from '@/contexts/AppContext';
import { recoverPassword, resetPassword } from '@/services/auth';
import { typography } from '@/theme';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { theme } = useApp();

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Etapa 1: Envio do pedido de recuperação
  const handleRecover = async () => {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      Alert.alert('Atenção', 'Informe seu e-mail cadastrado.');
      return;
    }

    if (!EMAIL_PATTERN.test(cleanEmail)) {
      Alert.alert('Atenção', 'Informe um endereço de e-mail válido.');
      return;
    }

    try {
      setLoading(true);
      const res = await recoverPassword(cleanEmail);

      if (res.token) {
        setToken(res.token);
        setStep('reset');
        Alert.alert(
          'Solicitação confirmada',
          'Identificamos sua conta. Agora crie uma nova senha para concluir o acesso.',
        );
      } else {
        Alert.alert(
          'Instruções enviadas',
          res.mensagem || 'Verifique sua caixa de entrada para continuar.',
        );
      }
    } catch (error) {
      Alert.alert(
        'Erro na solicitação',
        error instanceof Error ? error.message : 'Não foi possível solicitar a recuperação.',
      );
    } finally {
      setLoading(false);
    }
  };

  // Etapa 2: Redefinição com o token
  const handleReset = async () => {
    if (!newPassword || !confirmPassword) {
      Alert.alert('Atenção', 'Preencha a nova senha e a confirmação.');
      return;
    }

    if (newPassword.length < 8) {
      Alert.alert('Atenção', 'A nova senha deve ter pelo menos 8 caracteres.');
      return;
    }

    if (newPassword !== confirmPassword) {
      Alert.alert('Atenção', 'As senhas não coincidem.');
      return;
    }

    try {
      setLoading(true);
      const res = await resetPassword(token, newPassword);

      Alert.alert(
        'Senha redefinida!',
        res.mensagem || 'Sua senha foi alterada com sucesso. Faça login para continuar.',
        [
          {
            text: 'Ir para login',
            onPress: () => router.replace('/login' as any),
          },
        ],
      );
    } catch (error) {
      Alert.alert(
        'Erro ao redefinir',
        error instanceof Error ? error.message : 'Falha ao salvar nova senha.',
      );
    } finally {
      setLoading(false);
    }
  };

  if (step === 'reset') {
    return (
      <AuthShell
        title="Criar nova senha"
        subtitle={`Defina sua nova senha para ${email.trim()}.`}
      >
        <InputField
          label="Nova senha"
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder="Mínimo de 8 caracteres"
          secureTextEntry
          autoCapitalize="none"
        />

        <InputField
          label="Confirmar nova senha"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Repita a nova senha"
          secureTextEntry
          autoCapitalize="none"
        />

        <PrimaryButton
          title="Salvar nova senha"
          onPress={handleReset}
          loading={loading}
        />

        <Text
          onPress={() => setStep('request')}
          style={[styles.backLink, { color: theme.primary, marginTop: 10 }]}
        >
          Informar outro e-mail
        </Text>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Recuperar senha"
      subtitle="Informe seu e-mail para continuar."
    >
      <InputField
        label="E-mail cadastrado"
        value={email}
        onChangeText={setEmail}
        placeholder="seu@email.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />

      <PrimaryButton
        title="Enviar instruções"
        onPress={handleRecover}
        loading={loading}
      />

      <Link
        href="/login"
        style={[styles.backLink, { color: theme.primary }]}
      >
        Voltar para login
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
