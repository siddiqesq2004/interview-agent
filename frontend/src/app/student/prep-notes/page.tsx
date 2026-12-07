"use client";
import React, { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { Pencil, FileText, Send, Trash2, X, Plus, Bold, Italic, Underline, Strikethrough, List, ListOrdered, Edit3 } from "lucide-react";
import type { ReactSketchCanvasRef } from "react-sketch-canvas";

const ReactSketchCanvas = dynamic(() => import("react-sketch-canvas").then(mod => mod.ReactSketchCanvas), { ssr: false });

interface Note {
  id: number;
  content: string;
  created_at: string;
}

export default function PrepNotesPage() {
  const router = useRouter();
  const [notes, setNotes] = useState<Note[]>([]);
  const [newNote, setNewNote] = useState("");
  const [mode, setMode] = useState<"text" | "draw">("text");
  const [isAdding, setIsAdding] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  
  const canvasRef = useRef<ReactSketchCanvasRef>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchNotes = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        router.push("/auth/login");
        return;
      }
      try {
        const res = await fetch("/api/v1/prep/notes", { 
          headers: { Authorization: `Bearer ${token}` } 
        });
        if (res.ok) setNotes(await res.json());
      } catch (e) {
        console.error(e);
      }
    };
    fetchNotes();
  }, [router]);

  // When opening the editor, if we are editing, populate the contentEditable
  useEffect(() => {
    if (isAdding && mode === "text" && editorRef.current) {
      editorRef.current.innerHTML = newNote;
    }
  }, [isAdding, mode]); // run when the editor mounts

  const execCmd = (command: string, value: string | undefined = undefined) => {
    document.execCommand(command, false, value);
    if (editorRef.current) {
      editorRef.current.focus();
      setNewNote(editorRef.current.innerHTML);
    }
  };

  const handleEditorInput = () => {
    if (editorRef.current) {
      setNewNote(editorRef.current.innerHTML);
    }
  };

  const handleAddTextNote = async () => {
    if (!newNote.trim() || newNote === "<br>") return;
    await submitNote(newNote);
  };

  const handleAddDrawNote = async () => {
    if (!canvasRef.current) return;
    try {
      const base64Image = await canvasRef.current.exportImage("png");
      const imgHtml = `<img src="${base64Image}" alt="Drawing" className="max-w-full rounded shadow-sm border border-slate-200" />`;
      await submitNote(imgHtml);
    } catch (e) {
      console.error(e);
    }
  };

  const submitNote = async (content: string) => {
    const token = localStorage.getItem("token");
    const method = editingNoteId ? "PUT" : "POST";
    const url = editingNoteId ? `/api/v1/prep/notes/${editingNoteId}` : "/api/v1/prep/notes";
    
    try {
      const res = await fetch(url, {
        method: method,
        headers: { 
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ content })
      });
      if (res.ok) {
        const savedNote = await res.json();
        
        if (editingNoteId) {
          setNotes(notes.map(n => n.id === editingNoteId ? savedNote : n));
        } else {
          setNotes([savedNote, ...notes]);
        }
        
        closeEditor();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteNote = async (id: number) => {
    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`/api/v1/prep/notes/${id}`, {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        setNotes(notes.filter(n => n.id !== id));
      }
    } catch (e) {
      console.error(e);
    }
  };

  const openEditNote = (note: Note) => {
    setEditingNoteId(note.id);
    setNewNote(note.content);
    setMode("text");
    setIsAdding(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openNewNote = () => {
    setEditingNoteId(null);
    setNewNote("");
    setIsAdding(true);
  };

  const closeEditor = () => {
    setIsAdding(false);
    setEditingNoteId(null);
    setNewNote("");
    if (editorRef.current) {
        editorRef.current.innerHTML = "";
    }
    if (canvasRef.current) {
      canvasRef.current.clearCanvas();
    }
  };

  return (
    <div className="p-8 pb-20 max-w-5xl mx-auto min-h-screen">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">My Prep Notes</h1>
          <p className="text-slate-600 mt-2">Jot down quick tips, draw diagrams, or save reminders.</p>
        </div>
        {!isAdding && (
          <button 
            onClick={openNewNote}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-bold shadow-sm transition-colors flex items-center space-x-2"
          >
            <Plus className="w-5 h-5" />
            <span>New Note</span>
          </button>
        )}
      </div>

      <div className="animate-in fade-in slide-in-from-bottom-6 duration-700 space-y-6">
        
        {/* ADD NOTE SECTION */}
        {isAdding && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-md animate-in slide-in-from-top-4 duration-300">
            <div className="flex items-center justify-between mb-4 border-b border-slate-100 pb-4">
              <div className="flex items-center space-x-4">
                <h3 className="font-bold text-slate-800 text-lg mr-4">{editingNoteId ? 'Edit Note' : 'Create Note'}</h3>
                {!editingNoteId && (
                  <div className="flex space-x-2">
                    <button 
                      onClick={() => setMode("text")}
                      className={`px-4 py-2 rounded-lg font-medium flex items-center space-x-2 transition-colors ${
                        mode === "text" ? "bg-emerald-100 text-emerald-800" : "text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      <FileText className="w-4 h-4" />
                      <span>Rich Text</span>
                    </button>
                    <button 
                      onClick={() => setMode("draw")}
                      className={`px-4 py-2 rounded-lg font-medium flex items-center space-x-2 transition-colors ${
                        mode === "draw" ? "bg-indigo-100 text-indigo-800" : "text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Draw</span>
                    </button>
                  </div>
                )}
              </div>
              <button onClick={closeEditor} className="text-slate-400 hover:text-slate-600">
                <X className="w-6 h-6" />
              </button>
            </div>

            {mode === "text" ? (
              <div className="space-y-4">
                <div className="border border-slate-200 rounded-xl overflow-hidden flex flex-col bg-white">
                  {/* Toolbar */}
                  <div className="flex items-center space-x-1 border-b border-slate-200 p-2 bg-slate-50">
                    <button onMouseDown={(e) => { e.preventDefault(); execCmd('bold'); }} className="p-2 text-slate-600 hover:bg-slate-200 rounded" title="Bold"><Bold className="w-4 h-4" /></button>
                    <button onMouseDown={(e) => { e.preventDefault(); execCmd('italic'); }} className="p-2 text-slate-600 hover:bg-slate-200 rounded" title="Italic"><Italic className="w-4 h-4" /></button>
                    <button onMouseDown={(e) => { e.preventDefault(); execCmd('underline'); }} className="p-2 text-slate-600 hover:bg-slate-200 rounded" title="Underline"><Underline className="w-4 h-4" /></button>
                    <button onMouseDown={(e) => { e.preventDefault(); execCmd('strikeThrough'); }} className="p-2 text-slate-600 hover:bg-slate-200 rounded" title="Strikethrough"><Strikethrough className="w-4 h-4" /></button>
                    <div className="w-px h-6 bg-slate-300 mx-1"></div>
                    <button onMouseDown={(e) => { e.preventDefault(); execCmd('insertUnorderedList'); }} className="p-2 text-slate-600 hover:bg-slate-200 rounded" title="Bullet List"><List className="w-4 h-4" /></button>
                    <button onMouseDown={(e) => { e.preventDefault(); execCmd('insertOrderedList'); }} className="p-2 text-slate-600 hover:bg-slate-200 rounded" title="Numbered List"><ListOrdered className="w-4 h-4" /></button>
                  </div>
                  {/* Editor Area */}
                  <div 
                    ref={editorRef}
                    contentEditable
                    onInput={handleEditorInput}
                    className="p-4 min-h-[200px] outline-none max-w-none text-sm [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mb-1"
                    style={{ minHeight: '200px' }}
                    suppressContentEditableWarning={true}
                  />
                  {!newNote && (
                    <div className="absolute pointer-events-none mt-[52px] ml-4 text-slate-400 text-sm">
                      Type your notes here...
                    </div>
                  )}
                </div>
                <div className="flex justify-end">
                  <button 
                    onClick={handleAddTextNote}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-2.5 rounded-lg font-bold shadow-sm flex items-center space-x-2"
                  >
                    <span>{editingNoteId ? 'Update Note' : 'Save Note'}</span>
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="border border-slate-200 rounded-xl overflow-hidden h-[300px] bg-slate-50 relative">
                  <ReactSketchCanvas
                    ref={canvasRef}
                    strokeWidth={4}
                    strokeColor="#334155"
                    canvasColor="transparent"
                  />
                  <div className="absolute bottom-4 right-4 flex space-x-2">
                    <button 
                      onClick={() => canvasRef.current?.undo()}
                      className="bg-white px-3 py-1.5 rounded shadow text-sm font-medium text-slate-600 border border-slate-200"
                    >
                      Undo
                    </button>
                    <button 
                      onClick={() => canvasRef.current?.clearCanvas()}
                      className="bg-white px-3 py-1.5 rounded shadow text-sm font-medium text-red-600 border border-red-200 hover:bg-red-50"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button 
                    onClick={handleAddDrawNote}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2.5 rounded-lg font-bold shadow-sm flex items-center space-x-2"
                  >
                    <span>Save Drawing</span>
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* NOTES LIST */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm min-h-[400px]">
          <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center">
            <span className="text-emerald-500 mr-2">📚</span> Saved Notes
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {notes.length > 0 ? notes.map((note) => (
              <div key={note.id} className="bg-slate-50/50 border border-slate-200 p-5 rounded-2xl group relative hover:shadow-md transition-all">
                <div 
                  className="max-w-none text-slate-700 mb-4 overflow-x-auto text-sm [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mb-1" 
                  dangerouslySetInnerHTML={{ __html: note.content }} 
                />
                
                <div className="absolute top-4 right-4 flex space-x-1 opacity-0 group-hover:opacity-100 transition-all bg-slate-50/90 p-1 rounded-lg">
                  <button 
                    onClick={() => openEditNote(note)}
                    className="text-slate-400 hover:text-emerald-500 hover:bg-emerald-50 p-2 rounded-full transition-all"
                    title="Edit Note"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button 
                    onClick={() => handleDeleteNote(note.id)}
                    className="text-slate-400 hover:text-red-500 hover:bg-red-50 p-2 rounded-full transition-all"
                    title="Delete Note"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="text-xs font-medium text-slate-400 border-t border-slate-200 pt-3 flex justify-between items-center">
                  <span>{new Date(note.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                  <span>{new Date(note.created_at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
            )) : (
              <div className="col-span-full flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                  <FileText className="w-8 h-8 text-slate-300" />
                </div>
                <p className="text-slate-500 font-medium">No notes yet.</p>
                <p className="text-sm text-slate-400 mt-1">Click "New Note" to get started.</p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
