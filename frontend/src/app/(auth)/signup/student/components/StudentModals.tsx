'use client';

import React from 'react';
import LegalDocumentModal from '@/components/legal/LegalDocumentModal';
import { ROSE, ROSE_DARK } from './StudentFormFields';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccept?: () => void;
}

export const PrivacyModal: React.FC<ModalProps> = ({ isOpen, onClose, onAccept }) => (
  <LegalDocumentModal
    isOpen={isOpen}
    onClose={onClose}
    onAccept={onAccept}
    documentType="privacy"
    accentColor={ROSE}
    accentDarkColor={ROSE_DARK}
  />
);

export const TermsModal: React.FC<ModalProps> = ({ isOpen, onClose, onAccept }) => (
  <LegalDocumentModal
    isOpen={isOpen}
    onClose={onClose}
    onAccept={onAccept}
    documentType="terms"
    accentColor={ROSE}
    accentDarkColor={ROSE_DARK}
  />
);
