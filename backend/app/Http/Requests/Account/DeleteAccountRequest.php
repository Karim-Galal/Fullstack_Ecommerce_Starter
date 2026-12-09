<?php

namespace App\Http\Requests\Account;

use Illuminate\Foundation\Http\FormRequest;

class DeleteAccountRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'confirmation' => ['required', 'accepted'],
            'current_password' => ['nullable', 'string'],
            'confirm_email' => ['nullable', 'string', 'email', 'max:255'],
        ];
    }
}
