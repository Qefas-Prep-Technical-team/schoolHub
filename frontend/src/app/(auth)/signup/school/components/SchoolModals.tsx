'use client';

import React from 'react';
import LegalDocumentModal from '@/components/legal/LegalDocumentModal';
import { BLUE, BLUE_DARK } from './SchoolFormFields';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccept?: () => void;
}

export const SchoolPrivacyModal: React.FC<ModalProps> = ({ isOpen, onClose, onAccept }) => (
  <LegalDocumentModal
    isOpen={isOpen}
    onClose={onClose}
    onAccept={onAccept}
    documentType="privacy"
    accentColor={BLUE}
    accentDarkColor={BLUE_DARK}
  />
);

export const SchoolTermsModal: React.FC<ModalProps> = ({ isOpen, onClose, onAccept }) => (
  <LegalDocumentModal
    isOpen={isOpen}
    onClose={onClose}
    onAccept={onAccept}
    documentType="terms"
    accentColor={BLUE}
    accentDarkColor={BLUE_DARK}
  />
);
