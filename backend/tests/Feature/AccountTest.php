<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use App\Notifications\PendingEmailVerificationNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class AccountTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_user_can_update_profile_name(): void
    {
        $user = User::factory()->create(['name' => 'Old Name']);

        $response = $this->actingAs($user, 'sanctum')
            ->patchJson('/api/v1/account/profile', ['name' => 'New Name']);

        $response->assertOk()
            ->assertJsonPath('user.name', 'New Name');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'name' => 'New Name',
        ]);
    }

    public function test_unauthenticated_profile_update_is_rejected(): void
    {
        $this->patchJson('/api/v1/account/profile', ['name' => 'New Name'])
            ->assertStatus(401);
    }

    public function test_profile_update_rejects_privileged_fields(): void
    {
        $user = User::factory()->create([
            'role' => 'customer',
            'status' => 'active',
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->patchJson('/api/v1/account/profile', [
                'name' => 'Changed',
                'role' => 'master_admin',
                'status' => 'inactive',
                'permissions' => ['users.view'],
                'google_id' => 'forged-google-id',
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['role', 'status', 'permissions', 'google_id']);

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'role' => 'customer',
            'status' => 'active',
        ]);
    }

    public function test_profile_update_rejects_invalid_name(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user, 'sanctum')
            ->patchJson('/api/v1/account/profile', ['name' => ''])
            ->assertStatus(422)
            ->assertJsonValidationErrors('name');
    }

    public function test_profile_update_only_affects_the_authenticated_user(): void
    {
        $actor = User::factory()->create(['name' => 'Actor']);
        $other = User::factory()->create(['name' => 'Other']);

        $this->actingAs($actor, 'sanctum')
            ->patchJson('/api/v1/account/profile', [
                'name' => 'Updated',
                'user_id' => $other->id,
            ])
            ->assertOk();

        $this->assertSame('Updated', $actor->fresh()->name);
        $this->assertSame('Other', $other->fresh()->name);
    }

    public function test_email_change_request_stores_pending_email_and_sends_verification(): void
    {
        Notification::fake();

        $user = User::factory()->create([
            'email' => 'old@example.com',
            'password' => Hash::make('password'),
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/account/email', [
                'email' => 'New@Example.com',
                'current_password' => 'password',
            ]);

        $response->assertOk()
            ->assertJsonPath('user.pending_email', 'new@example.com');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'email' => 'old@example.com',
            'pending_email' => 'new@example.com',
        ]);

        Notification::assertSentOnDemand(
            PendingEmailVerificationNotification::class,
            function ($notification, $channels, $notifiable) {
                return $notifiable->routes['mail'] === 'new@example.com';
            }
        );
    }

    public function test_email_change_requires_correct_current_password_for_password_accounts(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('password'),
        ]);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/account/email', [
                'email' => 'new@example.com',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('current_password');

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/account/email', [
                'email' => 'new@example.com',
                'current_password' => 'wrong-password',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('current_password');

        $this->assertNull($user->fresh()->pending_email);
    }

    public function test_google_account_can_request_email_change_without_current_password(): void
    {
        Notification::fake();

        $user = User::factory()->create([
            'google_id' => 'google-123',
            'password' => Hash::make('unusable-random-password'),
        ]);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/account/email', ['email' => 'new@example.com'])
            ->assertOk();

        $this->assertSame('new@example.com', $user->fresh()->pending_email);
    }

    public function test_email_change_rejects_duplicate_current_or_pending_email(): void
    {
        $existing = User::factory()->create(['email' => 'taken@example.com']);
        $pending = User::factory()->create(['pending_email' => 'pending@example.com']);
        $user = User::factory()->create([
            'email' => 'mine@example.com',
            'password' => Hash::make('password'),
        ]);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/account/email', [
                'email' => 'taken@example.com',
                'current_password' => 'password',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/account/email', [
                'email' => 'pending@example.com',
                'current_password' => 'password',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/account/email', [
                'email' => 'mine@example.com',
                'current_password' => 'password',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');

        $this->assertSame($existing->id, $existing->fresh()->id);
        $this->assertSame($pending->id, $pending->fresh()->id);
    }

    public function test_pending_email_stays_unverified_until_the_signed_link_is_used(): void
    {
        $user = User::factory()->unverified()->create([
            'email' => 'old@example.com',
            'password' => Hash::make('password'),
        ]);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/account/email', [
                'email' => 'new@example.com',
                'current_password' => 'password',
            ])
            ->assertOk();

        $user->refresh();

        $this->assertSame('old@example.com', $user->email);
        $this->assertSame('new@example.com', $user->pending_email);
        $this->assertNull($user->email_verified_at);

        $url = URL::temporarySignedRoute(
            'account.pending-email.verify',
            now()->addMinutes(60),
            ['id' => $user->id, 'hash' => sha1('new@example.com')]
        );

        $this->getJson($url)
            ->assertOk()
            ->assertJsonPath('user.email', 'new@example.com');

        $user->refresh();

        $this->assertSame('new@example.com', $user->email);
        $this->assertNull($user->pending_email);
        $this->assertNotNull($user->email_verified_at);
    }

    public function test_old_verification_link_cannot_verify_a_newer_pending_email(): void
    {
        $user = User::factory()->create([
            'email' => 'old@example.com',
            'password' => Hash::make('password'),
        ]);

        $user->forceFill(['pending_email' => 'first@example.com'])->save();

        $oldUrl = URL::temporarySignedRoute(
            'account.pending-email.verify',
            now()->addMinutes(60),
            ['id' => $user->id, 'hash' => sha1('first@example.com')]
        );

        $user->forceFill(['pending_email' => 'second@example.com'])->save();

        $this->getJson($oldUrl)
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');

        $user->refresh();

        $this->assertSame('old@example.com', $user->email);
        $this->assertSame('second@example.com', $user->pending_email);
    }

    public function test_tampered_pending_email_link_is_rejected(): void
    {
        $user = User::factory()->create();
        $user->forceFill(['pending_email' => 'new@example.com'])->save();

        $url = URL::temporarySignedRoute(
            'account.pending-email.verify',
            now()->addMinutes(60),
            ['id' => $user->id, 'hash' => sha1('new@example.com')]
        );

        $this->getJson($url.'&signature=invalid')
            ->assertStatus(403);

        $this->assertSame('new@example.com', $user->fresh()->pending_email);
    }

    public function test_pending_email_change_can_be_cancelled_and_resent(): void
    {
        Notification::fake();

        $user = User::factory()->create([
            'email' => 'old@example.com',
            'password' => Hash::make('password'),
        ]);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/account/email/resend')
            ->assertStatus(422)
            ->assertJsonValidationErrors('email');

        $user->forceFill(['pending_email' => 'new@example.com'])->save();

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/account/email/resend')
            ->assertOk();

        Notification::assertSentOnDemand(PendingEmailVerificationNotification::class);

        $this->actingAs($user, 'sanctum')
            ->deleteJson('/api/v1/account/email/pending')
            ->assertOk();

        $this->assertNull($user->fresh()->pending_email);
    }

    public function test_existing_email_verification_accepts_laravel_sha1_hash(): void
    {
        $user = User::factory()->unverified()->create([
            'email' => 'verify@example.com',
        ]);

        $url = URL::temporarySignedRoute(
            'verification.verify',
            now()->addMinutes(60),
            ['id' => $user->id, 'hash' => sha1($user->email)]
        );

        $this->getJson($url)
            ->assertOk()
            ->assertJson(['message' => 'Email verified successfully.']);

        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_existing_email_verification_rejects_an_unsigned_link(): void
    {
        $user = User::factory()->unverified()->create([
            'email' => 'unsigned@example.com',
        ]);

        $this->getJson('/api/v1/auth/email/verify/'.$user->id.'/'.sha1($user->email))
            ->assertStatus(403);

        $this->assertNull($user->fresh()->email_verified_at);
    }

    public function test_google_account_email_change_rejects_a_supplied_wrong_password(): void
    {
        $user = User::factory()->create([
            'google_id' => 'google-123',
            'password' => Hash::make('unusable-random-password'),
        ]);

        $this->actingAs($user, 'sanctum')
            ->postJson('/api/v1/account/email', [
                'email' => 'new@example.com',
                'current_password' => 'wrong-password',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('current_password');

        $this->assertNull($user->fresh()->pending_email);
    }

    public function test_password_change_requires_correct_current_password_and_confirmation(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('password'),
        ]);

        $this->actingAs($user, 'sanctum')
            ->putJson('/api/v1/account/password', [
                'current_password' => 'wrong-password',
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('current_password');

        $this->actingAs($user, 'sanctum')
            ->putJson('/api/v1/account/password', [
                'current_password' => 'password',
                'password' => 'new-password',
                'password_confirmation' => 'different-password',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('password');

        $this->assertTrue(Hash::check('password', $user->fresh()->password));
    }

    public function test_password_change_hashes_password_and_revokes_other_tokens(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('password'),
        ]);

        $current = $user->createToken('current-device');
        $other = $user->createToken('other-device');

        $this->withHeader('Authorization', 'Bearer '.$current->plainTextToken)
            ->putJson('/api/v1/account/password', [
                'current_password' => 'password',
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ])
            ->assertOk();

        $this->assertTrue(Hash::check('new-password', $user->fresh()->password));
        $this->assertDatabaseHas('personal_access_tokens', [
            'id' => $current->accessToken->id,
        ]);
        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $other->accessToken->id,
        ]);
    }

    public function test_google_only_account_can_set_a_password_without_current_password(): void
    {
        $user = User::factory()->create([
            'google_id' => 'google-123',
            'password' => Hash::make('unusable-random-password'),
        ]);

        $this->actingAs($user, 'sanctum')
            ->putJson('/api/v1/account/password', [
                'password' => 'new-password',
                'password_confirmation' => 'new-password',
            ])
            ->assertOk();

        $this->assertTrue(Hash::check('new-password', $user->fresh()->password));
    }

    public function test_token_list_exposes_safe_fields_and_marks_current_token(): void
    {
        $user = User::factory()->create();
        $current = $user->createToken('current-device');

        $response = $this->withHeader('Authorization', 'Bearer '.$current->plainTextToken)
            ->getJson('/api/v1/auth/tokens')
            ->assertOk();

        $response->assertJsonStructure([
            '*' => [
                'id',
                'name',
                'abilities',
                'last_used_at',
                'expires_at',
                'created_at',
                'is_current',
            ],
        ]);

        $tokens = $response->json();

        $this->assertArrayNotHasKey('token', $tokens[0]);
        $this->assertTrue(collect($tokens)->firstWhere('name', 'current-device')['is_current']);
    }

    public function test_authenticated_user_can_revoke_other_tokens_without_current_token(): void
    {
        $user = User::factory()->create();
        $current = $user->createToken('current-device');
        $other = $user->createToken('other-device');

        $this->withHeader('Authorization', 'Bearer '.$current->plainTextToken)
            ->deleteJson('/api/v1/account/tokens/others')
            ->assertOk()
            ->assertJsonPath('revoked', 1);

        $this->assertDatabaseHas('personal_access_tokens', [
            'id' => $current->accessToken->id,
        ]);
        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $other->accessToken->id,
        ]);
    }

    public function test_revoking_other_tokens_also_ends_other_sessions(): void
    {
        $user = User::factory()->create();
        $current = $user->createToken('current-device');

        DB::table('sessions')->insert([
            [
                'id' => 'other-session-one',
                'user_id' => $user->id,
                'ip_address' => '127.0.0.1',
                'user_agent' => 'test',
                'payload' => 'payload',
                'last_activity' => time(),
            ],
            [
                'id' => 'other-session-two',
                'user_id' => $user->id,
                'ip_address' => '127.0.0.2',
                'user_agent' => 'test',
                'payload' => 'payload',
                'last_activity' => time(),
            ],
        ]);

        $this->withHeader('Authorization', 'Bearer '.$current->plainTextToken)
            ->deleteJson('/api/v1/account/tokens/others')
            ->assertOk();

        $this->assertDatabaseMissing('sessions', [
            'user_id' => $user->id,
        ]);
    }

    public function test_customer_account_deletion_soft_deletes_and_preserves_orders(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('password'),
        ]);
        $order = Order::factory()->create(['user_id' => $user->id]);
        $token = $user->createToken('current-device');

        DB::table('sessions')->insert([
            'id' => 'other-session',
            'user_id' => $user->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'test',
            'payload' => 'payload',
            'last_activity' => time(),
        ]);

        $this->withHeader('Authorization', 'Bearer '.$token->plainTextToken)
            ->deleteJson('/api/v1/account', [
                'confirmation' => true,
                'current_password' => 'password',
            ])
            ->assertOk();

        $this->assertSoftDeleted('users', ['id' => $user->id]);
        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'user_id' => $user->id,
        ]);
        $this->assertDatabaseMissing('personal_access_tokens', [
            'tokenable_id' => $user->id,
        ]);
        $this->assertDatabaseMissing('sessions', [
            'user_id' => $user->id,
        ]);
    }

    public function test_deleted_account_releases_its_pending_email_address(): void
    {
        Notification::fake();

        $user = User::factory()->create([
            'password' => Hash::make('password'),
        ]);
        $user->forceFill(['pending_email' => 'release@example.com'])->save();

        $this->actingAs($user, 'sanctum')
            ->deleteJson('/api/v1/account', [
                'confirmation' => true,
                'current_password' => 'password',
            ])
            ->assertOk();

        $this->assertSoftDeleted('users', ['id' => $user->id]);
        $this->assertNull($user->fresh()->pending_email);

        $other = User::factory()->create([
            'email' => 'other@example.com',
            'password' => Hash::make('password'),
        ]);

        $this->actingAs($other, 'sanctum')
            ->postJson('/api/v1/account/email', [
                'email' => 'release@example.com',
                'current_password' => 'password',
            ])
            ->assertOk();

        $this->assertSame('release@example.com', $other->fresh()->pending_email);
    }

    public function test_account_deletion_requires_identity_verification(): void
    {
        $user = User::factory()->create([
            'password' => Hash::make('password'),
        ]);

        $this->actingAs($user, 'sanctum')
            ->deleteJson('/api/v1/account', [
                'confirmation' => true,
                'current_password' => 'wrong-password',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('current_password');

        $this->assertNotSoftDeleted('users', ['id' => $user->id]);
    }

    public function test_google_account_deletion_requires_email_confirmation(): void
    {
        $user = User::factory()->create([
            'email' => 'google@example.com',
            'google_id' => 'google-123',
            'password' => Hash::make('unusable-random-password'),
        ]);

        $this->actingAs($user, 'sanctum')
            ->deleteJson('/api/v1/account', [
                'confirmation' => true,
                'confirm_email' => 'wrong@example.com',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('confirm_email');

        $this->actingAs($user, 'sanctum')
            ->deleteJson('/api/v1/account', [
                'confirmation' => true,
                'confirm_email' => 'google@example.com',
            ])
            ->assertOk();

        $this->assertSoftDeleted('users', ['id' => $user->id]);
    }

    public function test_last_active_master_admin_cannot_delete_account(): void
    {
        $admin = User::factory()->create([
            'role' => 'master_admin',
            'status' => 'active',
            'password' => Hash::make('password'),
        ]);

        $this->actingAs($admin, 'sanctum')
            ->deleteJson('/api/v1/account', [
                'confirmation' => true,
                'current_password' => 'password',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors('account');

        $this->assertNotSoftDeleted('users', ['id' => $admin->id]);
    }

    public function test_master_admin_can_delete_account_when_another_active_master_admin_exists(): void
    {
        User::factory()->create([
            'role' => 'master_admin',
            'status' => 'active',
        ]);

        $admin = User::factory()->create([
            'role' => 'master_admin',
            'status' => 'active',
            'password' => Hash::make('password'),
        ]);

        $this->actingAs($admin, 'sanctum')
            ->deleteJson('/api/v1/account', [
                'confirmation' => true,
                'current_password' => 'password',
            ])
            ->assertOk();

        $this->assertSoftDeleted('users', ['id' => $admin->id]);
    }

    public function test_staff_account_deletion_is_soft_and_preserves_records(): void
    {
        $staff = User::factory()->create([
            'role' => 'staff',
            'status' => 'active',
            'permissions' => ['products.view'],
            'password' => Hash::make('password'),
        ]);

        $this->actingAs($staff, 'sanctum')
            ->deleteJson('/api/v1/account', [
                'confirmation' => true,
                'current_password' => 'password',
            ])
            ->assertOk();

        $this->assertSoftDeleted('users', ['id' => $staff->id]);
    }

    public function test_unauthenticated_account_deletion_is_rejected(): void
    {
        $this->deleteJson('/api/v1/account', [
            'confirmation' => true,
        ])->assertStatus(401);
    }

    public function test_self_service_deletion_only_targets_the_authenticated_account(): void
    {
        $actor = User::factory()->create([
            'password' => Hash::make('password'),
        ]);
        $other = User::factory()->create();

        $this->actingAs($actor, 'sanctum')
            ->deleteJson('/api/v1/account', [
                'confirmation' => true,
                'current_password' => 'password',
                'user_id' => $other->id,
            ])
            ->assertOk();

        $this->assertSoftDeleted('users', ['id' => $actor->id]);
        $this->assertNotSoftDeleted('users', ['id' => $other->id]);
    }
}
