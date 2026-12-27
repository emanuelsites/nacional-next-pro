import type { VercelRequest, VercelResponse } from '@vercel/node';
import nodemailer from 'nodemailer';

type Participant = {
  nome?: string;
  telefone_comercial?: string;
  telefone_celular?: string;
  email?: string;
};

type EnrollmentData = {
  courseName: string;
  courseDate: string;
  enrollmentType: string;
  dadosGerais: Record<string, string>;
  responsavelInscricao: Record<string, string>;
  responsavelPagamento: Record<string, string>;
  participantes: Participant[];
};

const escapeHtml = (value: unknown) => String(value ?? '-').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#039;',
}[char] as string));

const field = (label: string, value: unknown) =>
  `<div style="margin:4px 0"><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value || '-')}</div>`;

function buildEmailHtml(data: EnrollmentData) {
  const isPF = data.enrollmentType === 'pessoa_fisica';
  const participantes = (data.participantes || []).map((participant, index) => `
    <div style="margin:10px 0;padding:10px;background:#f5f5f5;border-radius:4px">
      <strong>Participante ${index + 1}</strong>
      ${field('Nome', participant.nome)}
      ${field('Telefone comercial', participant.telefone_comercial)}
      ${field('Telefone celular', participant.telefone_celular)}
      ${field('E-mail', participant.email)}
    </div>
  `).join('');

  return `<!doctype html><html><body style="font-family:Arial,sans-serif;line-height:1.5;color:#333">
    <div style="max-width:680px;margin:auto">
      <div style="background:#e84e24;color:#fff;padding:20px;border-radius:8px 8px 0 0;text-align:center">
        <h1 style="margin:0">Nova inscrição recebida</h1>
        <p style="margin:5px 0 0">Nacional Treinamentos</p>
      </div>
      <div style="padding:20px;border:1px solid #ddd">
        <h2>Informações do curso</h2>
        ${field('Curso', data.courseName)}
        ${field('Data e local', data.courseDate)}
        ${field('Tipo de inscrição', isPF ? 'Pessoa Física' : 'Pessoa Jurídica')}
        <h2>Dados ${isPF ? 'pessoais' : 'da empresa/órgão'}</h2>
        ${field('Razão social/Nome', data.dadosGerais?.razao_social)}
        ${field(isPF ? 'CPF' : 'CNPJ', data.dadosGerais?.cnpj_cpf)}
        ${field('Endereço', data.dadosGerais?.endereco)}
        ${field('Bairro', data.dadosGerais?.bairro)}
        ${field('CEP', data.dadosGerais?.cep)}
        ${field('Cidade/UF', `${data.dadosGerais?.cidade || '-'} / ${data.dadosGerais?.uf || '-'}`)}
        ${field('Telefone comercial', data.dadosGerais?.telefone_comercial)}
        ${field('Telefone celular', data.dadosGerais?.telefone_celular)}
        ${field('E-mail', data.dadosGerais?.email)}
        <h2>Responsável pela inscrição</h2>
        ${field('Nome', data.responsavelInscricao?.nome)}
        ${field('Telefone comercial', data.responsavelInscricao?.telefone_comercial)}
        ${field('Telefone celular', data.responsavelInscricao?.telefone_celular)}
        ${field('E-mail', data.responsavelInscricao?.email)}
        <h2>Responsável pelo pagamento</h2>
        ${field('Nome', data.responsavelPagamento?.nome)}
        ${field('Telefone comercial', data.responsavelPagamento?.telefone_comercial)}
        ${field('Telefone celular', data.responsavelPagamento?.telefone_celular)}
        ${field('E-mail', data.responsavelPagamento?.email)}
        <h2>Participantes (${data.participantes?.length || 0})</h2>
        ${participantes}
      </div>
      <p style="font-size:12px;color:#666;text-align:center">Mensagem enviada automaticamente pelo sistema de inscrições.</p>
    </div>
  </body></html>`;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');

  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido' });

  const smtpUser = process.env.SMTP_USER;
  const smtpPassword = process.env.SMTP_PASSWORD;
  const smtpHost = process.env.SMTP_HOST || 'mail.nacionaltreinamentos.com.br';
  const smtpPort = Number(process.env.SMTP_PORT || '587');
  const smtpSecure = (process.env.SMTP_SECURE || 'false').toLowerCase() === 'true';
  const sender = process.env.SMTP_FROM || smtpUser;
  const to = process.env.SMTP_TO || 'nacional@nacionaltreinamentos.com.br';
  const cc = process.env.SMTP_CC || 'emanuel001@gmail.com';

  if (!smtpUser || !smtpPassword || !sender) {
    return res.status(500).json({ error: 'Serviço de e-mail não configurado.' });
  }

  try {
    const data = req.body as EnrollmentData;
    if (!data?.courseName || !data?.dadosGerais || !data?.participantes?.length) {
      return res.status(400).json({ error: 'Dados da inscrição incompletos.' });
    }

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      requireTLS: false,
      auth: { user: smtpUser, pass: smtpPassword },
    });

    await transporter.sendMail({
      from: sender,
      to,
      cc,
      subject: `Nova inscrição: ${data.courseName} - ${data.dadosGerais.razao_social || 'Participante'}`,
      html: buildEmailHtml(data),
    });

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Erro ao enviar ficha por SMTP:', error instanceof Error ? error.message : 'erro desconhecido');
    return res.status(500).json({ error: 'Não foi possível enviar a ficha por e-mail.' });
  }
}
