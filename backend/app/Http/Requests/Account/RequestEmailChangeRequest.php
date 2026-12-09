<?php

namespace App\Http\Requests\Account;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class RequestEmailChangeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('email')) {
            $this->merge([
                'email' => Str::lower(trim((string) $this->input('email'))),
            ]);
        }
    }

    public function rules(): array
    {
        $user = $this->user();

        return [
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($user?->getKey()),
                Rule::unique('users', 'pending_email')->ignore($user?->getKey()),
                function (string $attribute, mixed $value, \Closure $fail) use ($user): void {
                    if ($user && Str::lower((string) $value) === Str::lower((string) $user->email)) {
                        $fail(__('api.email_same_as_current'));
                    }
                },
            ],
            'current_password' => ['nullable', 'string'],
        ];
    }
}
