'use client';

import { useState, useRef, useEffect } from 'react';
import { writeMessageToPng, readMessageFromPng } from '@/lib/png-utils';
import { encryptMessage, decryptMessage, isEncryptedPayload, isFilePayload, bufferToBase64 } from '@/lib/crypto-utils';
import { 
  Eye, 
  EyeOff, 
  Link as LinkIcon, 
  MessageSquare, 
  Download, 
  UploadCloud, 
  Copy, 
  Check, 
  ExternalLink, 
  FileImage, 
  AlertCircle, 
  Trash2, 
  Globe, 
  Lock, 
  Unlock,
  CheckCircle2,
  Sparkles,
  File
} from 'lucide-react';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'write' | 'read'>('write');
  const [file, setFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  
  // Write tab states
  const [contentType, setContentType] = useState<'text' | 'link' | 'file'>('text');
  const [message, setMessage] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [hiddenFile, setHiddenFile] = useState<File | null>(null);
  const [usePasscode, setUsePasscode] = useState(false);
  const [passcode, setPasscode] = useState('');
  const [showWritePasscode, setShowWritePasscode] = useState(false);
  
  // Read tab states
  const [resultType, setResultType] = useState<'text' | 'link' | 'file' | 'none' | null>(null);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [revealedFile, setRevealedFile] = useState<{ fileName: string; mimeType: string; size: number; blobUrl: string } | null>(null);
  const [isUrlOpened, setIsUrlOpened] = useState(false);
  const [encryptedPayload, setEncryptedPayload] = useState<string | null>(null);
  const [readPasscode, setReadPasscode] = useState('');
  const [showReadPasscode, setShowReadPasscode] = useState(false);
  
  // App general states
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [copied, setCopied] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [autoRedirect, setAutoRedirect] = useState(true);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const hiddenFileInputRef = useRef<HTMLInputElement>(null);

  const clearReadWriteStates = () => {
    setResultMessage(null);
    setResultType(null);
    setIsUrlOpened(false);
    setStatus(null);
    setEncryptedPayload(null);
    setReadPasscode('');
    setHiddenFile(null);
    setRevealedFile((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev.blobUrl);
      }
      return null;
    });
    if (hiddenFileInputRef.current) {
      hiddenFileInputRef.current.value = '';
    }
  };

  // Clear states when active tab changes or file changes
  useEffect(() => {
    clearReadWriteStates();
  }, [activeTab]);

  // Clean up object URL when component unmounts or file changes
  useEffect(() => {
    return () => {
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      if (selectedFile.type !== 'image/png') {
        setStatus({ text: 'Por favor, selecione apenas arquivos de imagem PNG.', type: 'error' });
        return;
      }
      setFile(selectedFile);
      clearReadWriteStates();
      
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
      setImagePreview(URL.createObjectURL(selectedFile));
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile.type !== 'image/png') {
        setStatus({ text: 'Por favor, selecione apenas arquivos de imagem PNG.', type: 'error' });
        return;
      }
      setFile(droppedFile);
      clearReadWriteStates();
      
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }
      setImagePreview(URL.createObjectURL(droppedFile));
    }
  };

  const removeFile = () => {
    setFile(null);
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
      setImagePreview(null);
    }
    clearReadWriteStates();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getFormattedUrl = (url: string): string => {
    let trimmed = url.trim();
    if (!trimmed) return '';
    if (!/^https?:\/\//i.test(trimmed)) {
      return `https://${trimmed}`;
    }
    return trimmed;
  };

  const isValidUrlPattern = (text: string): boolean => {
    const trimmed = text.trim();
    if (!trimmed) return false;
    
    // Check if it has a URL protocol or looks like a domain name
    try {
      if (/^https?:\/\//i.test(trimmed)) {
        new URL(trimmed);
        return true;
      }
      // Test format domain.xyz
      const tempUrl = new URL('https://' + trimmed);
      return tempUrl.hostname.includes('.') && tempUrl.hostname.split('.').pop()!.length >= 2;
    } catch {
      return false;
    }
  };

  const processDecryptedMessage = (decryptedMsg: string) => {
    const cleanMsg = decryptedMsg.trim();

    // Check if it's a file payload
    if (isFilePayload(cleanMsg)) {
      try {
        const parsed = JSON.parse(cleanMsg);
        const binary = atob(parsed.fileData);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: parsed.mimeType });
        const blobUrl = URL.createObjectURL(blob);
        
        setRevealedFile({
          fileName: parsed.fileName,
          mimeType: parsed.mimeType,
          size: bytes.length,
          blobUrl: blobUrl
        });
        setResultType('file');
        setStatus({ text: `Ficheiro "${parsed.fileName}" extraído com sucesso! Download iniciado.`, type: 'success' });
        
        // Trigger automatic download
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = parsed.fileName;
        a.click();
        
        return;
      } catch (err) {
        setStatus({ text: 'Erro ao extrair ficheiro: ' + (err as Error).message, type: 'error' });
        return;
      }
    }

    const isLink = isValidUrlPattern(cleanMsg);
    const finalPayload = isLink ? getFormattedUrl(cleanMsg) : decryptedMsg;

    setResultMessage(finalPayload);
    setResultType(isLink ? 'link' : 'text');
    setStatus(null);

    // If it's a link and auto-redirect is enabled, try to open it immediately
    if (isLink && autoRedirect) {
      try {
        const openedWindow = window.open(finalPayload, '_blank', 'noopener,noreferrer');
        if (openedWindow) {
          setIsUrlOpened(true);
          setStatus({ text: 'Link oculto detectado e aberto em uma nova aba!', type: 'success' });
        } else {
          // Blocked by popup blocker
          setIsUrlOpened(false);
          setStatus({ 
            text: 'Link detectado! O navegador bloqueou a abertura automática. Clique no botão abaixo para acessar.', 
            type: 'info' 
          });
        }
      } catch (popupErr) {
        setIsUrlOpened(false);
        setStatus({ 
          text: 'Link detectado! Clique no botão abaixo para abrir.', 
          type: 'info' 
        });
      }
    }
  };

  const handleWrite = async () => {
    if (!file) {
      setStatus({ text: 'Por favor, selecione uma imagem PNG.', type: 'error' });
      return;
    }

    let payload = '';
    if (contentType === 'text') {
      payload = message;
    } else if (contentType === 'link') {
      payload = getFormattedUrl(linkUrl);
    } else if (contentType === 'file') {
      if (!hiddenFile) {
        setStatus({ text: 'Por favor, selecione o ficheiro que deseja esconder.', type: 'error' });
        return;
      }
      if (hiddenFile.size > 15 * 1024 * 1024) {
        setStatus({ text: 'O tamanho do ficheiro não deve exceder 15MB.', type: 'error' });
        return;
      }
      setLoading(true);
      setStatus({ text: 'A codificar ficheiro em base64...', type: 'info' });
      try {
        const fileBuffer = await hiddenFile.arrayBuffer();
        const base64Data = bufferToBase64(fileBuffer);
        payload = JSON.stringify({
          isFile: true,
          fileName: hiddenFile.name,
          mimeType: hiddenFile.type,
          fileData: base64Data
        });
      } catch (err) {
        setStatus({ text: 'Erro ao processar o ficheiro: ' + (err as Error).message, type: 'error' });
        setLoading(false);
        return;
      }
    }

    if (!payload) {
      setStatus({ text: 'Por favor, insira o conteúdo a ser escondido.', type: 'error' });
      setLoading(false);
      return;
    }

    if (contentType === 'link' && !isValidUrlPattern(linkUrl)) {
      setStatus({ text: 'Por favor, insira um link válido.', type: 'error' });
      setLoading(false);
      return;
    }

    if (usePasscode && !passcode) {
      setStatus({ text: 'Por favor, insira o código de acesso para proteger o conteúdo.', type: 'error' });
      setLoading(false);
      return;
    }

    setLoading(true);
    setStatus(null);
    try {
      const buffer = await file.arrayBuffer();
      
      let finalPayload = payload;
      if (usePasscode && passcode) {
        finalPayload = await encryptMessage(payload, passcode);
      }

      const newBuffer = writeMessageToPng(buffer, finalPayload);
      const blob = new Blob([newBuffer], { type: 'image/png' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = contentType === 'link' 
        ? 'imagem_com_link.png' 
        : contentType === 'file' 
          ? 'imagem_com_ficheiro.png' 
          : 'imagem_com_mensagem.png';
      a.click();
      
      // Revoke the download URL after a delay
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      
      setStatus({ 
        text: contentType === 'link' 
          ? 'Link ocultado com sucesso! A imagem foi baixada.' 
          : contentType === 'file'
            ? 'Ficheiro ocultado com sucesso! A imagem foi baixada.'
            : 'Mensagem ocultada com sucesso! A imagem foi baixada.', 
        type: 'success' 
      });
    } catch (err) {
      setStatus({ text: 'Erro ao esconder dados: ' + (err as Error).message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleRead = async () => {
    if (!file) {
      setStatus({ text: 'Por favor, selecione uma imagem PNG.', type: 'error' });
      return;
    }
    
    setLoading(true);
    setStatus(null);
    clearReadWriteStates();

    try {
      const buffer = await file.arrayBuffer();
      const msg = readMessageFromPng(buffer);
      
      if (!msg) {
        setResultType('none');
        setResultMessage(null);
        setStatus({ text: 'Nenhum dado oculto encontrado nesta imagem.', type: 'info' });
        return;
      }

      if (isEncryptedPayload(msg)) {
        setEncryptedPayload(msg);
        setResultType(null);
        setStatus(null);
        return;
      }

      processDecryptedMessage(msg);
    } catch (err) {
      setStatus({ text: 'Erro ao ler a imagem: ' + (err as Error).message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleDecryptWithPasscode = async () => {
    if (!encryptedPayload) return;
    if (!readPasscode) {
      setStatus({ text: 'Por favor, insira o código de acesso.', type: 'error' });
      return;
    }

    setLoading(true);
    setStatus(null);
    try {
      const decrypted = await decryptMessage(encryptedPayload, readPasscode);
      processDecryptedMessage(decrypted);
      setEncryptedPayload(null);
    } catch (err) {
      setStatus({ text: (err as Error).message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const downloadRevealedFile = () => {
    if (!revealedFile) return;
    const a = document.createElement('a');
    a.href = revealedFile.blobUrl;
    a.download = revealedFile.fileName;
    a.click();
  };  const handleCopyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  // Safe hostname extractor for favicon preview
  const getDomainName = (url: string) => {
    try {
      return new URL(url).hostname;
    } catch {
      return 'link-oculto';
    }
  };

  return (
    <main className="min-h-screen bg-[#050505] text-neutral-100 font-sans flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background gradients blobs with orange/amber glow */}
      <div className="absolute -top-[300px] left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-to-b from-[#FF5A1F]/15 to-transparent rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-[#FF8C00]/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-2xl bg-[#0A0A0A]/90 backdrop-blur-2xl border border-neutral-800/60 rounded-2xl shadow-2xl p-6 md:p-8 relative z-10">
        
        {/* Header */}
        <div className="text-center mb-8 flex flex-col items-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#FF5A1F]/10 rounded-full border border-[#FF5A1F]/20 mb-4 text-[#FF5A1F]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#FF5A1F] animate-pulse" />
            <span className="text-[10px] font-bold tracking-wider uppercase">Secure Steganography</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white flex items-center justify-center gap-1.5">
            Nobody <span className="bg-gradient-to-r from-[#FF5A1F] to-[#FF8C00] bg-clip-text text-transparent">See</span>
          </h1>
          <p className="text-xs text-neutral-400 mt-2">
            Esconda e revele mensagens ou links em imagens PNG sem deixar rastros
          </p>
        </div>

        {/* Tab Controls */}
        <div className="grid grid-cols-2 p-1 bg-[#050505] rounded-xl border border-neutral-800/50 mb-6">
          <button 
            className={`flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer ${
              activeTab === 'write' 
                ? 'bg-[#FF5A1F] text-white shadow-lg shadow-[#FF5A1F]/10' 
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
            onClick={() => setActiveTab('write')}
          >
            <Lock className="w-4 h-4 text-white" />
            Ocultar Dado
          </button>
          <button 
            className={`flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-semibold transition-all duration-200 cursor-pointer ${
              activeTab === 'read' 
                ? 'bg-[#FF5A1F] text-white shadow-lg shadow-[#FF5A1F]/10' 
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
            onClick={() => setActiveTab('read')}
          >
            <Unlock className="w-4 h-4 text-white" />
            Revelar Dado
          </button>
        </div>

        {/* Status Toast Alert */}
        {status && (
          <div className={`mb-6 p-4 rounded-xl flex items-start gap-3 border text-sm transition-all duration-300 ${
            status.type === 'success' 
              ? 'bg-emerald-950/20 border-emerald-800/40 text-emerald-400' 
              : status.type === 'error' 
                ? 'bg-red-950/20 border-red-800/40 text-red-400' 
                : 'bg-[#FF5A1F]/10 border-[#FF5A1F]/20 text-[#FF5A1F]'
          }`}>
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-current" />
            <div className="flex-1 font-medium">{status.text}</div>
          </div>
        )}

        <div className="space-y-6">
          {/* File Picker Drag & Drop Zone */}
          <div 
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            onClick={() => !file && fileInputRef.current?.click()}
            className={`group border border-dashed rounded-2xl p-6 flex flex-col items-center justify-center transition-all duration-300 relative ${
              file 
                ? 'border-neutral-800 bg-[#050505]/40 cursor-default' 
                : dragActive
                  ? 'border-[#FF5A1F] bg-[#FF5A1F]/5 cursor-pointer scale-[1.01]'
                  : 'border-[#1A1A1A] hover:border-[#FF5A1F]/40 bg-[#050505]/20 hover:bg-[#050505]/40 cursor-pointer'
            }`}
          >
            <input 
              ref={fileInputRef}
              type="file" 
              accept="image/png" 
              onChange={handleFileChange} 
              className="hidden" 
            />

            {file && imagePreview ? (
              <div className="w-full flex flex-col md:flex-row items-center gap-6">
                <div className="relative w-32 h-32 rounded-lg overflow-hidden border border-neutral-800 shadow-inner bg-[#050505] flex-shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img 
                    src={imagePreview} 
                    alt="Preview" 
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 text-center md:text-left min-w-0 w-full">
                  <div className="flex items-center gap-2 justify-center md:justify-start">
                    <FileImage className="w-5 h-5 text-[#FF5A1F] flex-shrink-0" />
                    <h3 className="font-semibold text-neutral-200 truncate">{file.name}</h3>
                  </div>
                  <p className="text-xs text-neutral-500 mt-1">
                    Tamanho: {(file.size / 1024).toFixed(1)} KB
                  </p>
                  <button 
                    onClick={removeFile}
                    className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remover Imagem
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-6">
                <div className="mx-auto w-12 h-12 bg-[#050505] rounded-xl flex items-center justify-center border border-neutral-800 mb-4 group-hover:scale-110 group-hover:border-[#FF5A1F]/30 group-hover:bg-[#FF5A1F]/10 transition-all duration-300">
                  <UploadCloud className="w-6 h-6 text-neutral-400 group-hover:text-[#FF5A1F] transition-colors" />
                </div>
                <p className="font-semibold text-neutral-300 text-sm">
                  Arraste e solte sua imagem PNG aqui
                </p>
                <p className="text-xs text-neutral-500 mt-1.5">
                  Ou clique para navegar nos seus arquivos (Apenas imagens PNG)
                </p>
              </div>
            )}
          </div>
          
          {/* WRITE TAB CONTENT */}
          {activeTab === 'write' && (
            <div className="space-y-4 animate-in fade-in duration-300">
              
              {/* Message Type Selector */}
              <div>
                <label className="block text-[11px] font-bold text-neutral-500 uppercase tracking-wider mb-2">
                  Tipo de Conteúdo para Ocultar
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setContentType('text')}
                    className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 p-2.5 rounded-xl border text-sm font-medium transition-all cursor-pointer ${
                      contentType === 'text'
                        ? 'bg-[#0F0F0F] border-[#FF5A1F]/40 text-[#FF5A1F] shadow-[0_0_12px_rgba(255,90,31,0.1)]'
                        : 'bg-[#050505]/40 border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:text-neutral-300'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4 shrink-0" />
                    <span className="text-[11px] sm:text-xs">Texto</span>
                  </button>
                  <button
                    onClick={() => setContentType('link')}
                    className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 p-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      contentType === 'link'
                        ? 'bg-[#0F0F0F] border-[#FF5A1F]/40 text-[#FF5A1F] shadow-[0_0_12px_rgba(255,90,31,0.1)]'
                        : 'bg-[#050505]/40 border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:text-neutral-300'
                    }`}
                  >
                    <LinkIcon className="w-4 h-4 shrink-0" />
                    <span className="text-[11px] sm:text-xs">Link</span>
                  </button>
                  <button
                    onClick={() => setContentType('file')}
                    className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 p-2.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      contentType === 'file'
                        ? 'bg-[#0F0F0F] border-[#FF5A1F]/40 text-[#FF5A1F] shadow-[0_0_12px_rgba(255,90,31,0.1)]'
                        : 'bg-[#050505]/40 border-neutral-800 text-neutral-400 hover:border-neutral-700 hover:text-neutral-300'
                    }`}
                  >
                    <File className="w-4 h-4 shrink-0" />
                    <span className="text-[11px] sm:text-xs">Ficheiro</span>
                  </button>
                </div>
              </div>

              {/* Message Input Fields */}
              {contentType === 'text' && (
                <div className="space-y-1.5 animate-in fade-in duration-200">
                  <label className="block text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
                    Sua Mensagem Secreta
                  </label>
                  <textarea 
                    value={message} 
                    onChange={(e) => setMessage(e.target.value)} 
                    placeholder="Escreva a mensagem que deseja ocultar na imagem..." 
                    className="w-full h-32 px-4 py-3 bg-[#050505]/60 border border-neutral-800 rounded-xl focus:border-[#FF5A1F]/80 focus:ring-1 focus:ring-[#FF5A1F]/50 outline-none text-neutral-200 placeholder:text-neutral-750 text-sm transition-all resize-none font-sans leading-relaxed"
                    maxLength={1000}
                  />
                  <div className="flex justify-end text-xs text-neutral-550">
                    {message.length}/1000 caracteres
                  </div>
                </div>
              )}

              {contentType === 'link' && (
                <div className="space-y-1.5 animate-in fade-in duration-200">
                  <label className="block text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
                    Link de Destino
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500">
                      <Globe className="w-4 h-4" />
                    </div>
                    <input 
                      type="text"
                      value={linkUrl} 
                      onChange={(e) => setLinkUrl(e.target.value)} 
                      placeholder="ex: github.com/tiagomatias930" 
                      className="w-full pl-10 pr-4 py-3 bg-[#050505]/60 border border-neutral-800 rounded-xl focus:border-[#FF5A1F]/80 focus:ring-1 focus:ring-[#FF5A1F]/50 outline-none text-neutral-200 placeholder:text-neutral-700 text-sm transition-all"
                    />
                  </div>
                  {linkUrl && (
                    <div className="p-2.5 bg-[#050505]/80 rounded-lg border border-neutral-800 text-xs text-neutral-400 mt-1 flex items-center justify-between">
                      <span className="truncate">
                        Será salvo como: <strong className="text-[#FF5A1F]">{getFormattedUrl(linkUrl)}</strong>
                      </span>
                      {isValidUrlPattern(linkUrl) ? (
                        <span className="text-emerald-400 flex items-center gap-1 shrink-0 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Válido
                        </span>
                      ) : (
                        <span className="text-amber-400 shrink-0 font-medium">Link incompleto</span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* File Input for Hiding */}
              {contentType === 'file' && (
                <div className="space-y-2 animate-in fade-in duration-200">
                  <label className="block text-[11px] font-bold text-neutral-500 uppercase tracking-wider">
                    Ficheiro a Esconder (Máx. 15MB)
                  </label>
                  <input 
                    ref={hiddenFileInputRef}
                    type="file" 
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        const selected = e.target.files[0];
                        if (selected.size > 15 * 1024 * 1024) {
                          setStatus({ text: 'O tamanho do ficheiro excede o limite de 15MB.', type: 'error' });
                          setHiddenFile(null);
                          return;
                        }
                        setHiddenFile(selected);
                        setStatus(null);
                      }
                    }} 
                    className="hidden" 
                  />

                  {hiddenFile ? (
                    <div className="p-4 bg-[#050505]/80 border border-neutral-800 rounded-xl flex items-center justify-between gap-4 animate-in zoom-in-95 duration-150">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-[#FF5A1F]/10 flex items-center justify-center border border-[#FF5A1F]/20 text-[#FF5A1F] shrink-0">
                          <File className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-semibold text-neutral-200 truncate">{hiddenFile.name}</h4>
                          <p className="text-[10px] text-neutral-500 mt-0.5">
                            {(hiddenFile.size / 1024 / 1024).toFixed(2)} MB • {hiddenFile.type || 'Tipo desconhecido'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setHiddenFile(null);
                          if (hiddenFileInputRef.current) hiddenFileInputRef.current.value = '';
                        }}
                        className="p-1.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-lg text-neutral-400 hover:text-white transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div 
                      onClick={() => hiddenFileInputRef.current?.click()}
                      className="border border-dashed border-neutral-800 hover:border-[#FF5A1F]/40 bg-[#050505]/20 hover:bg-[#050505]/40 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-all duration-200"
                    >
                      <UploadCloud className="w-6 h-6 text-neutral-400 mb-2" />
                      <p className="text-xs font-semibold text-neutral-350">Clique para selecionar o ficheiro</p>
                      <p className="text-[10px] text-neutral-500 mt-1">Qualquer ficheiro com menos de 15MB</p>
                    </div>
                  )}
                </div>
              )}

              {/* Security Passcode Section */}
              <div className="p-4 bg-[#050505]/45 border border-neutral-800 rounded-2xl transition-all duration-300">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#FF5A1F]/10 flex items-center justify-center border border-[#FF5A1F]/20 text-[#FF5A1F]">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-neutral-300 tracking-wide uppercase flex items-center gap-1">Proteger com Código <Sparkles className="w-3 h-3 text-[#FF5A1F]" /></h4>
                      <p className="text-[11px] text-neutral-500">Criptografa o conteúdo com uma senha secreta</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input 
                      type="checkbox" 
                      checked={usePasscode} 
                      onChange={(e) => {
                        setUsePasscode(e.target.checked);
                        if (!e.target.checked) setPasscode('');
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-neutral-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-neutral-650 after:border-neutral-500 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#FF5A1F] peer-checked:after:bg-white peer-checked:after:border-transparent"></div>
                  </label>
                </div>
                
                {usePasscode && (
                  <div className="mt-4 pt-4 border-t border-neutral-800/60 animate-in fade-in slide-in-from-top-3 duration-200">
                    <label className="block text-[11px] font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">
                      Código de Acesso (Senha)
                    </label>
                    <div className="relative">
                      <input 
                        type={showWritePasscode ? 'text' : 'password'}
                        value={passcode} 
                        onChange={(e) => setPasscode(e.target.value)} 
                        placeholder="Digite o código para descriptografar mais tarde..." 
                        className="w-full px-4 py-2.5 bg-[#050505]/85 border border-neutral-800 rounded-xl focus:border-[#FF5A1F]/80 focus:ring-1 focus:ring-[#FF5A1F]/50 outline-none text-neutral-200 placeholder:text-neutral-600 text-sm transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowWritePasscode(!showWritePasscode)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-500 hover:text-neutral-350 transition-colors"
                      >
                        {showWritePasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}
              </div>

            </div>
          )}

          {/* READ TAB CONTENT */}
          {activeTab === 'read' && (
            <div className="space-y-4 animate-in fade-in duration-300">
              
              {/* Settings for link reading */}
              <div className="flex items-center justify-between p-3 bg-[#050505]/30 border border-neutral-800 rounded-xl">
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-neutral-300">Redirecionamento Automático</span>
                  <span className="text-[11px] text-neutral-500">Acessa o link oculto assim que a imagem for descriptografada</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={autoRedirect} 
                    onChange={(e) => setAutoRedirect(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-neutral-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-neutral-650 after:border-neutral-500 after:border after:rounded-full after:height-4 after:h-4 after:w-4 after:transition-all peer-checked:bg-[#FF5A1F] peer-checked:after:bg-white peer-checked:after:border-transparent"></div>
                </label>
              </div>

              {/* Encrypted payload detected - require passcode */}
              {encryptedPayload && (
                <div className="p-6 bg-[#050505]/50 border border-amber-500/20 rounded-2xl shadow-xl space-y-4 animate-in zoom-in-95 duration-200">
                  <div className="flex flex-col items-center text-center mb-2">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 text-amber-400 mb-3">
                      <Lock className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-neutral-200">Conteúdo Protegido</h3>
                    <p className="text-xs text-neutral-400 mt-1 max-w-sm">
                      Esta imagem contém uma mensagem criptografada. Digite o código de acesso correto para revelá-la.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                      Código de Acesso
                    </label>
                    <div className="relative">
                      <input 
                        type={showReadPasscode ? 'text' : 'password'}
                        value={readPasscode} 
                        onChange={(e) => setReadPasscode(e.target.value)} 
                        placeholder="Digite a senha de descriptografia..." 
                        className="w-full px-4 py-3 bg-[#050505]/80 border border-neutral-800 rounded-xl focus:border-[#FF5A1F]/80 focus:ring-1 focus:ring-[#FF5A1F]/50 outline-none text-neutral-200 placeholder:text-neutral-500 text-sm transition-all"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleDecryptWithPasscode();
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowReadPasscode(!showReadPasscode)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-500 hover:text-neutral-300 transition-colors"
                      >
                        {showReadPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={handleDecryptWithPasscode}
                    disabled={loading || !readPasscode}
                    className={`w-full py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all ${
                      loading || !readPasscode
                        ? 'bg-neutral-900 text-neutral-600 border border-neutral-800/85 cursor-not-allowed'
                        : 'bg-gradient-to-r from-[#FF5A1F] to-[#FF8C00] hover:from-[#FF6F3D] hover:to-[#FFA040] text-white shadow-lg shadow-[#FF5A1F]/10 active:scale-[0.98]'
                    }`}
                  >
                    {loading ? (
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Descriptografando...
                      </span>
                    ) : (
                      <>
                        <Unlock className="w-4 h-4" />
                        Revelar Conteúdo
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Decrypted Results block */}
              {resultType && resultType !== 'none' && resultMessage && (
                <div className="space-y-4 pt-2">
                  <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">
                    Dados Ocultos Encontrados
                  </div>

                  {resultType === 'file' && revealedFile ? (
                    <div className="bg-[#050505]/65 rounded-2xl border border-[#FF5A1F]/20 overflow-hidden shadow-lg shadow-[#FF5A1F]/5 animate-in zoom-in-95 duration-200">
                      
                      {/* Top banner */}
                      <div className="px-4 py-3 bg-[#FF5A1F]/10 border-b border-[#FF5A1F]/20 flex items-center justify-between">
                        <span className="text-xs font-bold text-[#FF5A1F] tracking-wide uppercase flex items-center gap-1.5">
                          <File className="w-3.5 h-3.5" />
                          Ficheiro Oculto Detectado
                        </span>
                      </div>

                      <div className="p-5 flex flex-col items-center text-center w-full">
                        {/* Media Previews based on MIME type */}
                        {revealedFile.mimeType.startsWith('image/') ? (
                          <div className="w-full max-h-64 rounded-xl overflow-hidden border border-neutral-800 bg-[#050505] flex items-center justify-center mb-4">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img 
                              src={revealedFile.blobUrl} 
                              alt={revealedFile.fileName}
                              className="max-w-full max-h-64 object-contain"
                            />
                          </div>
                        ) : revealedFile.mimeType.startsWith('video/') ? (
                          <div className="w-full max-h-64 rounded-xl overflow-hidden border border-neutral-800 bg-[#050505] flex items-center justify-center mb-4">
                            <video 
                              src={revealedFile.blobUrl} 
                              controls
                              className="max-w-full max-h-64 object-contain"
                            />
                          </div>
                        ) : revealedFile.mimeType.startsWith('audio/') ? (
                          <div className="w-full rounded-xl p-3 border border-neutral-800 bg-[#050505] flex flex-col gap-2 mb-4">
                            <audio 
                              src={revealedFile.blobUrl} 
                              controls
                              className="w-full"
                            />
                          </div>
                        ) : (
                          <div className="w-16 h-16 bg-[#0A0A0A] border border-neutral-800 rounded-2xl flex items-center justify-center mb-4 shadow-inner text-[#FF5A1F]">
                            <File className="w-8 h-8" />
                          </div>
                        )}

                        <h4 className="text-sm font-bold text-neutral-250 truncate max-w-full px-4">
                          {revealedFile.fileName}
                        </h4>
                        
                        <p className="text-xs text-neutral-500 mt-1">
                          Tamanho: {(revealedFile.size / 1024).toFixed(1)} KB ({(revealedFile.size / 1024 / 1024).toFixed(2)} MB)
                        </p>
                        <p className="text-[10px] text-neutral-600 mt-0.5 uppercase tracking-wider font-semibold">
                          Tipo: {revealedFile.mimeType || 'desconhecido'}
                        </p>

                        <div className="flex gap-3 w-full mt-6">
                          <button
                            onClick={downloadRevealedFile}
                            className="flex-1 bg-gradient-to-r from-[#FF5A1F] to-[#FF8C00] hover:from-[#FF6F3D] hover:to-[#FFA040] text-white text-sm font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-[#FF5A1F]/20 active:scale-[0.98] transition-all cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                            Baixar Ficheiro
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : resultType === 'link' ? (
                    <div className="bg-[#050505]/65 rounded-2xl border border-[#FF5A1F]/20 overflow-hidden shadow-lg shadow-[#FF5A1F]/5 animate-in zoom-in-95 duration-200">
                      
                      {/* Top banner */}
                      <div className="px-4 py-3 bg-[#FF5A1F]/10 border-b border-[#FF5A1F]/20 flex items-center justify-between">
                        <span className="text-xs font-bold text-[#FF5A1F] tracking-wide uppercase flex items-center gap-1.5">
                          <LinkIcon className="w-3.5 h-3.5" />
                          Link Seguro Detectado
                        </span>
                        {isUrlOpened && (
                          <span className="text-[11px] font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-800/40 px-2 py-0.5 rounded-full">
                            Aberto em nova aba
                          </span>
                        )}
                      </div>

                      <div className="p-5 flex flex-col items-center text-center">
                        {/* Domain Favicon or Visual Icon */}
                        <div className="w-16 h-16 bg-[#0A0A0A] border border-neutral-800 rounded-2xl flex items-center justify-center mb-3 shadow-inner overflow-hidden">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img 
                            src={`https://www.google.com/s2/favicons?sz=64&domain=${getDomainName(resultMessage)}`}
                            alt="Website Icon" 
                            onError={(e) => {
                              // If Google Favicon service fails or gets blocked, display Globe fallback
                              e.currentTarget.style.display = 'none';
                              const fallback = e.currentTarget.parentElement?.querySelector('.fallback-icon');
                              if (fallback) fallback.classList.remove('hidden');
                            }}
                            className="w-8 h-8 object-contain"
                          />
                          <Globe className="w-8 h-8 text-[#FF5A1F] hidden fallback-icon" />
                        </div>

                        {/* Domain Title */}
                        <span className="text-xs font-semibold text-neutral-500 tracking-wide uppercase">
                          {getDomainName(resultMessage)}
                        </span>
                        
                        {/* URL text */}
                        <a 
                          href={resultMessage}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-base font-bold text-[#FF5A1F] hover:text-[#FF8C00] hover:underline break-all mt-1 px-4 max-w-full"
                        >
                          {resultMessage}
                        </a>

                        {/* Action buttons */}
                        <div className="flex flex-col sm:flex-row gap-3 w-full mt-6">
                          <a 
                            href={resultMessage}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 bg-gradient-to-r from-[#FF5A1F] to-[#FF8C00] hover:from-[#FF6F3D] hover:to-[#FFA040] text-white text-sm font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-[#FF5A1F]/20 active:scale-[0.98] transition-all cursor-pointer"
                          >
                            <ExternalLink className="w-4 h-4" />
                            Acessar Link
                          </a>
                          <button
                            onClick={() => handleCopyToClipboard(resultMessage)}
                            className="flex-1 bg-[#0A0A0A] hover:bg-neutral-900 border border-neutral-800 text-neutral-200 hover:text-white text-sm font-semibold py-3 px-4 rounded-xl flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                          >
                            {copied ? (
                              <>
                                <Check className="w-4 h-4 text-emerald-400" />
                                Copiado!
                              </>
                            ) : (
                              <>
                                <Copy className="w-4 h-4" />
                                Copiar Link
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[#050505]/60 rounded-2xl border border-neutral-800 p-5 shadow-lg relative animate-in zoom-in-95 duration-200">
                      <div className="absolute top-4 right-4">
                        <button
                          onClick={() => handleCopyToClipboard(resultMessage)}
                          className="p-2 bg-[#0A0A0A] hover:bg-neutral-900 border border-neutral-800 hover:border-neutral-700/80 rounded-lg text-neutral-400 hover:text-white transition-all cursor-pointer"
                          title="Copiar mensagem"
                        >
                          {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>

                      <div className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-[#FF5A1F]" />
                        Mensagem de Texto
                      </div>

                      <p className="text-neutral-300 text-sm break-words whitespace-pre-wrap pr-10 leading-relaxed font-mono">
                        {resultMessage}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Submit Action Button */}
          {!(activeTab === 'read' && encryptedPayload) && (
            <button 
              onClick={activeTab === 'write' ? handleWrite : handleRead}
              disabled={loading || !file || (activeTab === 'write' && contentType === 'text' && !message) || (activeTab === 'write' && contentType === 'link' && !linkUrl) || (activeTab === 'write' && contentType === 'file' && !hiddenFile)}
              className={`w-full text-white py-3.5 px-6 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg transition-all duration-300 ${
                loading || !file || (activeTab === 'write' && contentType === 'text' && !message) || (activeTab === 'write' && contentType === 'link' && !linkUrl) || (activeTab === 'write' && contentType === 'file' && !hiddenFile)
                  ? 'bg-neutral-900 text-neutral-600 border border-neutral-900/80 cursor-not-allowed shadow-none'
                  : 'bg-gradient-to-r from-[#FF5A1F] via-[#FF733B] to-[#FF8C00] hover:from-[#FF6F3D] hover:to-[#FFA040] shadow-[#FF5A1F]/20 active:scale-[0.98]'
              }`}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Processando imagem...
                </span>
              ) : activeTab === 'write' ? (
                <>
                  <Download className="w-4.5 h-4.5" />
                  Esconder e Baixar PNG
                </>
              ) : (
                <>
                  <Unlock className="w-4.5 h-4.5" />
                  Descriptografar Imagem
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
