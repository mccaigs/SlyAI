"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Plus, Upload, FileText, Image as ImageIcon, FileIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface AttachmentOption {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  action: () => void;
}

interface AttachmentMenuProps {
  disabled?: boolean;
  onFileSelect?: (files: FileList) => void;
  onGoogleDriveSelect?: () => void;
}

export function AttachmentMenu({ disabled, onFileSelect, onGoogleDriveSelect }: AttachmentMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dropdownPosition, setDropdownPosition] = useState({ top: 0, left: 0 });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen && triggerRef.current) {
      const updatePosition = () => {
        const rect = triggerRef.current!.getBoundingClientRect();
        setDropdownPosition({
          top: rect.top - 8,
          left: rect.left,
        });
      };
      updatePosition();
      window.addEventListener('scroll', updatePosition, true);
      window.addEventListener('resize', updatePosition);
      return () => {
        window.removeEventListener('scroll', updatePosition, true);
        window.removeEventListener('resize', updatePosition);
      };
    }
  }, [isOpen]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      const clickedTrigger = triggerRef.current?.contains(target);
      const clickedDropdown = dropdownRef.current?.contains(target);
      if (!clickedTrigger && !clickedDropdown) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  const handleFileUpload = () => {
    fileInputRef.current?.click();
    setIsOpen(false);
  };

  const handleGoogleDrive = () => {
    onGoogleDriveSelect?.();
    setIsOpen(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onFileSelect?.(files);
    }
  };

  const attachmentOptions: AttachmentOption[] = [
    {
      id: 'upload',
      name: 'Upload files',
      description: 'PDFs, documents, images',
      icon: <Upload className="h-4 w-4" />,
      action: handleFileUpload,
    },
    {
      id: 'google-drive',
      name: 'Google Drive',
      description: 'Import from Drive',
      icon: (
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
          <path d="M7.71 3.5L1.15 15l3.42 6h6.84l6.56-11.5-3.42-6z"/>
          <path d="M14.29 3.5l-6.56 11.5 3.42 6h6.84l6.56-11.5-3.42-6z" opacity="0.6"/>
        </svg>
      ),
      action: handleGoogleDrive,
    },
  ];

  const dropdownContent = isOpen && mounted && (
    <div
      ref={dropdownRef}
      className={cn(
        "fixed z-50 min-w-[240px]",
        "rounded-xl border border-border bg-card/95 backdrop-blur-sm",
        "shadow-xl",
        "animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2"
      )}
      style={{
        top: `${dropdownPosition.top}px`,
        left: `${dropdownPosition.left}px`,
        transform: 'translateY(-100%)',
      }}
      role="menu"
    >
      <div className="p-1.5">
        {attachmentOptions.map(option => (
          <button
            key={option.id}
            type="button"
            onClick={option.action}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm",
              "hover:bg-muted/80 focus:bg-muted/80 focus:outline-none transition-colors"
            )}
            role="menuitem"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted">
              {option.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{option.name}</div>
              <div className="text-xs text-muted-foreground truncate">
                {option.description}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.gif,.webp"
        onChange={handleFileChange}
        className="hidden"
      />
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        disabled={disabled}
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-lg transition-colors",
          "border border-border/60 bg-background hover:bg-muted/50",
          "focus:outline-none focus:ring-2 focus:ring-primary/30",
          disabled && "opacity-50 cursor-not-allowed"
        )}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        title="Add attachments"
      >
        <Plus className="h-4 w-4" />
      </button>
      {mounted && createPortal(dropdownContent, document.body)}
    </>
  );
}
