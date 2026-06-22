'use client';

import { useState } from 'react';
import { writeMessageToPng, readMessageFromPng } from '@/lib/png-utils';

export default function Home() {
  const [activeTab, setActiveTab] = useState<'write' | 'read'>('write');
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setResultMessage(null);
    }
  };

  const handleWrite = async () => {
    if (!file || !message) return;
    setLoading(true);
    try {
      const buffer = await file.arrayBuffer();
      const newBuffer = writeMessageToPng(buffer, message);
      const blob = new Blob([newBuffer], { type: 'image/png' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mensagem_escondida.png';
      a.click();
      setResultMessage('Mensagem escondida com sucesso!');
    } catch (err) {
      setResultMessage('Erro ao esconder mensagem: ' + err);
    } finally {
      setLoading(false);
    }
  };

  const handleRead = async () => {
    if (!file) return;
    setLoading(true);
    try {
      const buffer = await file.arrayBuffer();
      const msg = readMessageFromPng(buffer);
      setResultMessage(msg ? `Mensagem encontrada: ${msg}` : 'Nenhuma mensagem encontrada.');
    } catch (err) {
      setResultMessage('Erro ao ler mensagem: ' + err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-md p-6">
        <h1 className="text-2xl font-bold mb-6 text-center">Image Message Exchange</h1>
        
        <div className="flex border-b mb-6">
          <button 
            className={`flex-1 py-2 ${activeTab === 'write' ? 'border-b-2 border-blue-500 font-bold' : ''}`}
            onClick={() => setActiveTab('write')}
          >
            Escrever Mensagem
          </button>
          <button 
            className={`flex-1 py-2 ${activeTab === 'read' ? 'border-b-2 border-blue-500 font-bold' : ''}`}
            onClick={() => setActiveTab('read')}
          >
            Ler Mensagem
          </button>
        </div>

        <div className="space-y-4">
          <input type="file" accept="image/png" onChange={handleFileChange} className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" />
          
          {activeTab === 'write' && (
            <textarea 
              value={message} 
              onChange={(e) => setMessage(e.target.value)} 
              placeholder="Escreva sua mensagem aqui..." 
              className="w-full p-2 border rounded"
            />
          )}

          <button 
            onClick={activeTab === 'write' ? handleWrite : handleRead}
            disabled={loading || !file || (activeTab === 'write' && !message)}
            className="w-full bg-blue-600 text-white py-2 rounded hover:bg-blue-700 disabled:bg-gray-400"
          >
            {loading ? 'Processando...' : activeTab === 'write' ? 'Esconder Mensagem' : 'Ler Mensagem'}
          </button>

          {resultMessage && (
            <div className={`p-4 rounded ${resultMessage.startsWith('Erro') ? 'bg-red-100' : 'bg-green-100'}`}>
              {resultMessage}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
