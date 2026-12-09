<?php

namespace App\Http\Requests\Account;

use Illuminate\Foundation\Http\FormRequest;

class UpdateProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],

            // Privileged and internal fields are never editable from the
            // personal account endpoint, even if a client sends them.
            'email' => ['prohibited'],
            'password' => ['prohibited'],
            'role' => ['prohibited'],
            'status' => ['prohibited'],
            'permissions' => ['prohibited'],
            'google_id' => ['prohibited'],
            'approved_at' => ['prohibited'],
            'approved_by' => ['prohibited'],
            'email_verified_at' => ['prohibited'],
            'pending_email' => ['prohibited'],
        ];
    }
}
