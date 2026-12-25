use soroban_sdk::{
    testutils::{Address as _, Ledger as _},
    Address, Bytes, BytesN, Env,
};

use crate::{
    commitment::{commitment, Key},
    AuctionContract, Side,
};

const AUCTION: &str = "CAJ57UVYAU7UVZPHWYKQFXX4B46KFRBRT37TWUVWAYXRZ7IVZL3OU6RF";
const OWNER: &str = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";
const TESTNET: &[u8] = b"Test SDF Network ; September 2015";
const BY_AUCTION: &str = "bc99521429217082d59bfd28c078f8f682b74dd9a41f6f6ecb77b697ab83f511";
const BY_SLOT: &str = "b3dbd1c6579decb74c830875fa53843d1f6294fcd48cfe02cbd7fca25deebeff";

#[test]
fn sealed_bids_hash_to_the_vectors_the_sdk_checks() {
    let env = Env::default();
    let network_id = env.crypto().sha256(&Bytes::from_slice(&env, TESTNET));
    env.ledger().set_network_id(network_id.to_array());
    let auction = Address::from_str(&env, AUCTION);
    env.register_at(
        &auction,
        AuctionContract,
        (
            Address::generate(&env),
            Address::generate(&env),
            Address::generate(&env),
        ),
    );
    let owner = Address::from_str(&env, OWNER);
    let salt = BytesN::from_array(&env, &core::array::from_fn(|i| i as u8));
    let hex = |key: Key| -> std::string::String {
        env.as_contract(&auction, || {
            commitment(&env, key, &owner, Side::Bid, 412, &salt)
        })
        .to_array()
        .iter()
        .map(|byte| std::format!("{byte:02x}"))
        .collect()
    };
    assert_eq!(hex(Key::Auction(7)), BY_AUCTION);
    assert_eq!(hex(Key::Slot(3, 11)), BY_SLOT);
}
