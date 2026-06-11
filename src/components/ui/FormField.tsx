'use client';

import * as React from 'react';

interface FormFieldProps {
  label: React.ReactNode;
  htmlFor?: string;
  required?: boolean;
  /** Pesan error field-level; tampil di bawah input dengan role=alert. */
  error?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}

/** Wrapper field form: label + slot input + error field-level. */
export default function FormField({ label, htmlFor, required, error, hint, children }: FormFieldProps) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-gray-700 mb-1">
        {label} {required && <span className="text-red-500">*</span>}
        {hint && <span className="text-gray-500 font-normal"> {hint}</span>}
      </label>
      {children}
      {error && (
        <p role="alert" className="text-sm text-red-600 mt-1">
          {error}
        </p>
      )}
    </div>
  );
}
