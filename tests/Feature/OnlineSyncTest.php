<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\OnlineSync;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Tests\TestCase;

class OnlineSyncTest extends TestCase
{
    use RefreshDatabase;

    private const KEY = 'test-sync-key-0123456789-0123456789';

    private ?string $saved = null;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->seed(DatabaseSeeder::class);

        $path = storage_path('app/online-sync.json');
        $this->saved = File::exists($path) ? File::get($path) : null;
        File::delete($path);
        app(OnlineSync::class)->save(['url' => 'https://shop.example', 'key' => self::KEY]);
    }

    protected function tearDown(): void
    {
        $path = storage_path('app/online-sync.json');
        $this->saved === null ? File::delete($path) : File::put($path, $this->saved);
        parent::tearDown();
    }

    private function changePasswords(): void
    {
        User::query()->get()->each->update(['password' => 'a-much-better-secret']);
    }

    private function website(int $bills = 0): void
    {
        $tables = collect(OnlineSync::TABLES)->mapWithKeys(fn ($table) => [$table => Schema::getColumnListing($table)]);

        Http::fake([
            'https://shop.example/api/sync' => Http::response(['tables' => $tables, 'bills' => $bills]),
            '*' => Http::response(['ok' => true]),
        ]);
    }

    public function test_starter_passwords_are_never_sent(): void
    {
        $this->website();

        try {
            app(OnlineSync::class)->push();
            $this->fail('The sync should have been refused.');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('starter password', $e->getMessage());
        }

        Http::assertNothingSent();
    }

    public function test_data_is_uploaded_with_the_key_and_then_applied(): void
    {
        $this->changePasswords();
        $this->website();

        $counts = app(OnlineSync::class)->push();

        $this->assertSame(4, $counts['users']);
        Http::assertSent(fn (Request $request) => $request->hasHeader('X-Sync-Key', self::KEY)
            && str_ends_with($request->url(), '/parts/0')
            && json_decode(gzdecode($request->body()), true)['table'] === 'users');
        Http::assertSent(fn (Request $request) => str_ends_with($request->url(), '/apply') && $request['counts']['users'] === 4);
    }

    public function test_nothing_is_uploaded_when_online_has_more_bills(): void
    {
        $this->changePasswords();
        $this->website(bills: 5);

        try {
            app(OnlineSync::class)->push();
            $this->fail('The sync should have been refused.');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('Nothing was changed', $e->getMessage());
        }

        Http::assertSentCount(1);
    }

    public function test_the_key_is_stored_encrypted_and_never_shown(): void
    {
        $this->assertStringNotContainsString(self::KEY, File::get(storage_path('app/online-sync.json')));

        $this->actingAs(User::where('role', 'admin')->first())->get('/admin/sync')->assertOk()->assertDontSee(self::KEY);
        $this->actingAs(User::where('role', 'spares')->first())->get('/admin/sync')->assertForbidden();
    }
}
